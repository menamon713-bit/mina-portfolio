"use strict";

const { neon } = require("@neondatabase/serverless");
const { getClientKey } = require("./_lib/client-ip");
const { consume } = require("./_lib/rate-limit");
const { renderPublicPage } = require("./_lib/public-page");

const SLUG_PATTERN = /^[a-z0-9_-]{1,100}$/;
const RATE_WINDOW_SECONDS = 60;
const RATE_LIMIT = 120;

function sendError(res, status, message) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  return res.status(status).send(message);
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed.");
  }

  const rawSlug = req.query?.slug;
  if (typeof rawSlug !== "string") {
    return sendError(res, 404, "Page not found.");
  }

  const slug = rawSlug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug) || slug === "privacy-policy") {
    return sendError(res, 404, "Page not found.");
  }

  const clientKey = getClientKey(req);
  if (!clientKey) {
    return sendError(res, 400, "Invalid client address.");
  }

  try {
    const rate = await consume(
      "mash:public-page:" + clientKey,
      RATE_WINDOW_SECONDS,
      RATE_LIMIT
    );

    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfter));
      return sendError(res, 429, "Too many requests.");
    }
  } catch {
    console.error("[public-page] Rate limit service unavailable.");
    return sendError(res, 503, "Page service is temporarily unavailable.");
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (typeof databaseUrl !== "string" || !databaseUrl.trim()) {
    return sendError(res, 503, "Page service is temporarily unavailable.");
  }

  try {
    const sql = neon(databaseUrl);
    const rows = await sql.query(
      "SELECT page.slug, page.title_ar, page.title_en, " +
      "page.content_ar, page.content_en, page.updated_at, " +
      "seo.title_ar AS seo_title_ar, seo.title_en AS seo_title_en, " +
      "seo.description_ar, seo.description_en, seo.keywords_ar, " +
      "seo.keywords_en, seo.og_image, seo.canonical_url " +
      "FROM public.site_pages AS page " +
      "LEFT JOIN public.site_seo AS seo ON seo.page_slug = page.slug " +
      "WHERE LOWER(page.slug) = $1 AND page.is_published IS TRUE " +
      "ORDER BY page.id ASC LIMIT 2",
      [slug]
    );

    if (!Array.isArray(rows) || rows.length !== 1) {
      return sendError(
        res,
        Array.isArray(rows) && rows.length > 1 ? 409 : 404,
        Array.isArray(rows) && rows.length > 1
          ? "Page route is ambiguous."
          : "Page not found."
      );
    }

    const page = rows[0];
    const seo = {
      title_ar: page.seo_title_ar,
      title_en: page.seo_title_en,
      description_ar: page.description_ar,
      description_en: page.description_en,
      keywords_ar: page.keywords_ar,
      keywords_en: page.keywords_en,
      og_image: page.og_image,
      canonical_url: page.canonical_url
    };

    const language = req.query?.lang === "en" ? "en" : "ar";
    const html = renderPublicPage(page, seo, language);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("X-Robots-Tag", "index, follow");
    res.setHeader(
      "Cache-Control",
      "public, max-age=60, s-maxage=300, stale-while-revalidate=3600"
    );

    return res.status(200).send(html);
  } catch (error) {
    console.error("[public-page] Rendering failed.", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    return sendError(res, 503, "Page service is temporarily unavailable.");
  }
};
