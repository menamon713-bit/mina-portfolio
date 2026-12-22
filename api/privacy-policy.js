"use strict";

const { neon } = require("@neondatabase/serverless");
const { getClientKey } = require("./_lib/client-ip");
const { consume } = require("./_lib/rate-limit");

const SITE_URL = "https://mina-portfolio-pied.vercel.app";
const RATE_LIMIT = 30;
const RATE_WINDOW = 60;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function renderContent(rawContent, pageTitle) {
  const lines = String(rawContent || "").replace(/\r/g, "").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const value = paragraph.join(" ").trim();
    if (value) {
      if (value === pageTitle) {
        paragraph = [];
        return;
      }
      blocks.push({ type: "paragraph", value });
    }
    paragraph = [];
  };

  const flushList = () => {
    if (!list.length) return;
    blocks.push({ type: "list", value: list });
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

  return blocks.map((block) => {
    if (block.type === "list") {
      return "<ul>" + block.value.map((item) =>
        "<li>" + escapeHtml(item) + "</li>"
      ).join("") + "</ul>";
    }

    const value = block.value;
    const isHeading =
      value.length <= 80 &&
      !/[.!؟:؛]$/.test(value) &&
      !/[،,]/.test(value);

    return isHeading
      ? "<h2>" + escapeHtml(value) + "</h2>"
      : "<p>" + escapeHtml(value) + "</p>";
  }).join("\n");
}

function getCanonical(value) {
  if (typeof value !== "string" || !value.trim()) {
    return SITE_URL + "/privacy-policy";
  }

  try {
    const url = new URL(value, SITE_URL);
    if (
      url.protocol !== "https:" ||
      url.origin !== SITE_URL ||
      url.pathname === "/" ||
      url.search ||
      url.hash
    ) {
      return SITE_URL + "/privacy-policy";
    }
    return url.href;
  } catch {
    return SITE_URL + "/privacy-policy";
  }
}

function sendError(res, status, message) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  return res.status(status).send(message);
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Robots-Tag", "index, follow");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed.");
  }

  const clientKey = getClientKey(req);
  if (!clientKey) {
    return sendError(res, 400, "Invalid client address.");
  }

  try {
    const limit = await consume(
      `mash:privacy-policy:${clientKey}`,
      RATE_WINDOW,
      RATE_LIMIT
    );

    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return sendError(res, 429, "Too many requests. Please try again later.");
    }
  } catch (error) {
    console.error("[privacy-policy] Rate limit unavailable.", {
      name: error?.name || "UnknownError"
    });
    return sendError(res, 503, "Service temporarily unavailable.");
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (typeof databaseUrl !== "string" || !databaseUrl.trim()) {
    return sendError(res, 503, "Privacy policy is temporarily unavailable.");
  }

  try {
    const sql = neon(databaseUrl.trim());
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
      return sendError(res, 404, "Privacy policy not found.");
    }

    const english = req.query?.lang === "en";
    const title = String(
      english
        ? (page.seo_title_en || page.title_en)
        : (page.seo_title_ar || page.title_ar)
    );
    const content = english ? page.content_en : page.content_ar;
    const description = String(
      english
        ? (page.description_en || page.title_en)
        : (page.description_ar || page.title_ar)
    );
    const canonical = getCanonical(page.canonical_url);
    const direction = english ? "ltr" : "rtl";
    const language = english ? "en" : "ar";
    const switchUrl = english
      ? "/privacy-policy"
      : "/privacy-policy?lang=en";
    const switchLabel = english ? "العربية" : "English";
    const homeLabel = english ? "Back to Home" : "العودة للرئيسية";
    const lastModified = page.updated_at
      ? new Date(page.updated_at).toISOString()
      : "";

    const structuredData = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "PrivacyPolicy",
      name: title,
      url: canonical,
      inLanguage: language,
      dateModified: lastModified || undefined
    }).replace(/</g, "\\u003c");

    const html = `<!doctype html>
<html lang="${language}" dir="${direction}" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="stylesheet" href="/style.css?v=19">
  <meta name="theme-color" content="#070b14">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="M.A.S.H CYVEX">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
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
      ${renderContent(content, english ? page.title_en : page.title_ar)}
    </article>
    <footer class="public-page-footer">
      <a href="/" class="public-page-back">${homeLabel}</a>
    </footer>
  </main>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader(
      "Cache-Control",
      "public, max-age=60, s-maxage=300, stale-while-revalidate=3600"
    );
    return res.status(200).send(html);
  } catch (error) {
    console.error("[privacy-policy] Page rendering failed.", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    return sendError(res, 503, "Privacy policy is temporarily unavailable.");
  }
};
