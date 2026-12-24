"use strict";

const crypto = require("crypto");

const { neon } = require("@neondatabase/serverless");
const { getClientKey } = require("./_lib/client-ip");
const { consume } = require("./_lib/rate-limit");
const telegramWebhook = require("./_lib/telegram-monitor");
const { buildSitemap } = require("./_lib/sitemap");
const { runUptimeMonitor, sendMonitorTestNotifications } = require("./_lib/uptime-monitor");

const ALLOWED_WHATSAPP_APPS = Object.freeze({
  business: "com.whatsapp.w4b",
  messenger: "com.whatsapp"
});

const RATE_LIMIT = 120;
const RATE_WINDOW = 60;

function sendError(res, status, message) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json({ success: false, message });
}

async function enforceRateLimit(req, res) {
  const clientKey = getClientKey(req);

  if (!clientKey) {
    sendError(res, 400, "Invalid client address.");
    return false;
  }

  try {
    const result = await consume(
      `mash:public-api:${clientKey}`,
      RATE_WINDOW,
      RATE_LIMIT
    );

    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfter));
      sendError(res, 429, "Too many requests. Please try again later.");
      return false;
    }

    return true;
  } catch {
    console.error("[health] Rate limit service unavailable.");
    sendError(res, 503, "Service temporarily unavailable.");
    return false;
  }
}

function getDatabaseUrl() {
  const value = process.env.DATABASE_URL;
  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

async function isMaintenanceEnabled(sql) {
  // The public runtime role is granted SELECT access to this single setting
  // through a narrowly scoped RLS policy. Do not mint an admin RLS token here.
  const rows = await sql`
    SELECT setting_value
    FROM public.site_settings
    WHERE setting_key = 'maintenance_mode'
    LIMIT 1
  `;

  return rows[0]?.setting_value === true;
}

async function getSiteData(sql) {
  const [
    profile,
    skills,
    socialLinks,
    content,
    pages,
    seo
  ] = await Promise.all([
    sql`
      SELECT
        full_name, job_title, short_bio,
        about, location, profile_image
      FROM public.site_profile
      ORDER BY id ASC
      LIMIT 1
    `,
    sql`
      SELECT
        id, name_ar, name_en, icon,
        progress, category, sort_order
      FROM public.site_skills
      WHERE is_visible = TRUE
      ORDER BY sort_order ASC, id ASC
    `,
    sql`
      SELECT
        id, platform, label_ar, label_en,
        value, url, icon, sort_order
      FROM public.site_social_links
      WHERE is_visible = TRUE
      ORDER BY sort_order ASC, id ASC
    `,
    sql`
      SELECT
        content_key, section, title_ar, title_en,
        content_ar, content_en, sort_order
      FROM public.site_content
      WHERE is_visible = TRUE
      ORDER BY sort_order ASC, id ASC
    `,
    sql`
      SELECT
        slug, title_ar, title_en, content_ar, content_en
      FROM public.site_pages
      WHERE is_published = TRUE
      ORDER BY slug ASC
    `,
    sql`
      SELECT
        seo.page_slug,
        seo.title_ar,
        seo.title_en,
        seo.description_ar,
        seo.description_en,
        seo.keywords_ar,
        seo.keywords_en,
        seo.og_image,
        seo.canonical_url
      FROM public.site_seo AS seo
      INNER JOIN public.site_pages AS pages
        ON pages.slug = seo.page_slug
      WHERE pages.is_published = TRUE
      ORDER BY seo.page_slug ASC
    `
  ]);

  return {
    profile: profile[0] || null,
    skills,
    socialLinks,
    content,
    pages,
    seo
  };
}

async function getProjects(sql) {
  return sql`
    SELECT
      id,
      title_ar,
      title_en,
      description_ar,
      description_en,
      category_ar,
      category_en,
      image_url,
      live_url,
      github_url,
      details_type,
      details_ar,
      details_en,
      visual_style,
      sort_order
    FROM public.site_projects
    WHERE is_visible = TRUE
    ORDER BY sort_order ASC, id ASC
  `;
}


function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function renderPrivacyContent(rawContent, pageTitle) {
  const lines = String(rawContent || "").replace(/\r/g, "").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const value = paragraph.join(" ").trim();
    if (value && value !== pageTitle) {
      const heading = value.length <= 80 &&
        !/[.!؟:؛]$/.test(value) &&
        !/[،,]/.test(value);
      blocks.push(heading
        ? "<h2>" + escapeHtml(value) + "</h2>"
        : "<p>" + escapeHtml(value) + "</p>");
    }
    paragraph = [];
  };

  const flushList = () => {
    if (!list.length) return;
    blocks.push("<ul>" + list.map((item) =>
      "<li>" + escapeHtml(item) + "</li>"
    ).join("") + "</ul>");
    list = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks.join("\n");
}

async function handlePrivacyPolicy(sql, req, res) {
  try {
    const rows = await sql`
      SELECT
        page.title_ar,
        page.title_en,
        page.content_ar,
        page.content_en,
        page.updated_at,
        seo.title_ar AS seo_title_ar,
        seo.title_en AS seo_title_en,
        seo.description_ar,
        seo.description_en,
        seo.canonical_url
      FROM public.site_pages AS page
      LEFT JOIN public.site_seo AS seo
        ON seo.page_slug = page.slug
      WHERE page.slug = 'privacy-policy'
        AND page.is_published IS TRUE
      LIMIT 1
    `;

    const page = rows[0];
    if (!page) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.status(404).send("Privacy policy not found.");
    }

    const english = req.query?.lang === "en";
    const pageTitle = String(english ? page.title_en : page.title_ar);
    const title = String(
      english
        ? (page.seo_title_en || page.title_en)
        : (page.seo_title_ar || page.title_ar)
    );
    const description = String(
      english
        ? (page.description_en || page.title_en)
        : (page.description_ar || page.title_ar)
    );
    const canonical = "https://mina-portfolio-pied.vercel.app/privacy-policy";
    const direction = english ? "ltr" : "rtl";
    const language = english ? "en" : "ar";
    const switchUrl = english ? "/privacy-policy" : "/privacy-policy?lang=en";
    const switchLabel = english ? "العربية" : "English";
    const homeLabel = english ? "Back to Home" : "العودة للرئيسية";

    const structuredData = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "PrivacyPolicy",
      name: title,
      url: canonical,
      inLanguage: language,
      dateModified: page.updated_at
        ? new Date(page.updated_at).toISOString()
        : undefined
    }).replace(/</g, "\\\\u003c");

    const html = `<!doctype html>
<html lang="${language}" dir="${direction}" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${canonical}">
  <link rel="stylesheet" href="/style.css?v=26">
  <meta name="theme-color" content="#070b14">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="M.A.S.H CYVEX">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <script type="application/ld+json">${structuredData}</script>
</head>
<body>
  <header class="topbar">
    <a href="/" class="topbar-logo">M.A.S.H <span>CYVEX</span></a>
    <a href="${switchUrl}" class="language-btn">${switchLabel}</a>
  </header>
  <main class="public-page-container" dir="${direction}">
    <header class="public-page-header">
      <span class="public-page-kicker">M.A.S.H CYVEX</span>
      <h1 class="public-page-title">${escapeHtml(title)}</h1>
    </header>
    <article class="public-page-content">
      ${renderPrivacyContent(english ? page.content_en : page.content_ar, pageTitle)}
    </article>
    <footer class="public-page-footer">
      <a href="/" class="public-page-back">${homeLabel}</a>
    </footer>
  </main>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("X-Robots-Tag", "noindex, follow");
    res.setHeader(
      "Cache-Control",
      "public, max-age=60, s-maxage=300, stale-while-revalidate=3600"
    );
    return res.status(200).send(html);
  } catch (error) {
    console.error("[health] Privacy policy rendering failed.", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    return sendError(res, 503, "Privacy policy is temporarily unavailable.");
  }
}

function handleWhatsApp(req, res) {
  const app = req.query?.app;

  if (!app) {
    return res.status(200).json({
      success: true,
      status: "online"
    });
  }

  if (
    typeof app !== "string" ||
    !Object.prototype.hasOwnProperty.call(ALLOWED_WHATSAPP_APPS, app)
  ) {
    return sendError(res, 400, "Invalid WhatsApp application.");
  }

  const phone = process.env.WHATSAPP_PHONE;

  if (
    typeof phone !== "string" ||
    !/^[1-9]\d{7,14}$/.test(phone)
  ) {
    return sendError(res, 503, "WhatsApp is currently unavailable.");
  }

  const packageName = ALLOWED_WHATSAPP_APPS[app];
  const fallbackUrl = `https://wa.me/${phone}`;

  const intentUrl =
    `intent://send?phone=${phone}` +
    `#Intent;scheme=whatsapp;` +
    `package=${packageName};` +
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`;

  return res.redirect(302, intentUrl);
}

async function handleUptimeMonitor(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed.");
  }

  const expected = process.env.MONITOR_CRON_SECRET;
  const supplied = req.headers?.authorization;
  if (typeof expected !== "string" ||
      !/^[A-Za-z0-9_-]{32,256}$/.test(expected)) {
    return sendError(res, 503, "Monitoring is not configured.");
  }

  const expectedHeader = "Bearer " + expected;
  const suppliedBuffer = typeof supplied === "string"
    ? Buffer.from(supplied, "utf8")
    : Buffer.alloc(0);
  const expectedBuffer = Buffer.from(expectedHeader, "utf8");

  if (suppliedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    return sendError(res, 403, "Forbidden.");
  }

  try {
    if (req.query?.test === "telegram") {
      const result = await sendMonitorTestNotifications();
      return res.status(200).json({ success: true, test: result });
    }
    if (req.query?.test !== undefined) {
      return sendError(res, 400, "Invalid monitor test mode.");
    }

    const result = await runUptimeMonitor();
    const healthy = result?.ok === true;
    return res.status(healthy ? 200 : 503).json({
      success: healthy,
      monitor: result
    });
  } catch (error) {
    console.error("[health] Uptime monitor execution failed.", {
      name: error?.name || "UnknownError",
      code: error?.message || "MONITOR_FAILED"
    });
    return sendError(res, 503, "Monitoring execution failed.");
  }
}

module.exports = async function handler(req, res) {
  if (req.query?.telegram === "webhook") {
    return telegramWebhook(req, res);
  }

  if (req.query?.resource === "monitor") {
    return handleUptimeMonitor(req, res);
  }

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed.");
  }

  if (!(await enforceRateLimit(req, res))) return;

  const resource = req.query?.resource;

  if (
    resource !== undefined &&
    resource !== "site-data" &&
    resource !== "projects" &&
    resource !== "sitemap" &&
    resource !== "privacy-policy"
  ) {
    return sendError(res, 400, "Invalid resource.");
  }

  if (resource === "sitemap") {
    const databaseUrl = getDatabaseUrl();

    if (!databaseUrl) {
      return sendError(res, 503, "Sitemap is temporarily unavailable.");
    }

    try {
      const sql = neon(databaseUrl);
      const pages = await sql`
        SELECT
          pages.slug,
          pages.updated_at,
          seo.canonical_url
        FROM public.site_pages AS pages
        LEFT JOIN public.site_seo AS seo
          ON seo.page_slug = pages.slug
        WHERE pages.is_published IS TRUE
        ORDER BY pages.slug ASC
      `;

      const sitemap = buildSitemap(pages);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader(
        "Cache-Control",
        "public, max-age=300, s-maxage=300, stale-while-revalidate=3600"
      );

      return res.status(200).send(sitemap);
    } catch (error) {
      console.error("[health] Sitemap query failed.", {
        name: error?.name || "UnknownError",
        code: error?.code || "NO_CODE"
      });

      return sendError(res, 503, "Sitemap is temporarily unavailable.");
    }
  }

  if (resource === "privacy-policy") {
    const databaseUrl = getDatabaseUrl();

    if (!databaseUrl) {
      return sendError(res, 503, "Privacy policy is temporarily unavailable.");
    }

    try {
      const sql = neon(databaseUrl);
      return await handlePrivacyPolicy(sql, req, res);
    } catch (error) {
      console.error("[health] Privacy policy database request failed.", {
        name: error?.name || "UnknownError",
        code: error?.code || "NO_CODE"
      });
      return sendError(res, 503, "Privacy policy is temporarily unavailable.");
    }
  }

  if (resource === "site-data" || resource === "projects") {
    const databaseUrl = getDatabaseUrl();

    if (!databaseUrl) {
      return sendError(res, 503, "Website data is currently unavailable.");
    }

    try {
      const sql = neon(databaseUrl);

      if (resource === "site-data") {
        const maintenanceMode = await isMaintenanceEnabled(sql);

        if (maintenanceMode) {
          return res.status(200).json({
            success: true,
            maintenanceMode: true
          });
        }

        const data = await getSiteData(sql);

        return res.status(200).json({
          success: true,
          maintenanceMode: false,
          data
        });
      }

      const projects = await getProjects(sql);

      // Public project data can be safely cached at the edge.
      // Keep the browser cache short while allowing Vercel to serve stale data
      // briefly during revalidation, avoiding a database round-trip per visit.
      res.setHeader(
        "Cache-Control",
        "public, max-age=30, s-maxage=60, stale-while-revalidate=300"
      );

      return res.status(200).json({
        success: true,
        projects,
        count: projects.length
      });
    } catch (error) {
      console.error("[health] Public query failed.", {
        name: error?.name || "UnknownError",
        code: error?.code || "NO_CODE"
      });

      return sendError(
        res,
        503,
        resource === "site-data"
          ? "Website data is currently unavailable."
          : "Projects are currently unavailable."
      );
    }
  }

  return handleWhatsApp(req, res);
};
