"use strict";

const SITE_URL = "https://mina-portfolio-pied.vercel.app";
const SLUG_PATTERN = /^[a-zA-Z0-9_-]{1,100}$/;

function escapeXml(value) {
  return String(value).replace(/[<>&"'\\]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
    "'": "&apos;"
  })[character] || character);
}

function getLastModified(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
}

function getCanonicalUrl(page, baseUrl) {
  const fallback = new URL(`/${encodeURIComponent(page.slug)}`, baseUrl);

  if (typeof page.canonical_url !== "string" || !page.canonical_url.trim()) {
    return fallback.href;
  }

  try {
    const candidate = new URL(page.canonical_url, baseUrl);

    if (
      candidate.protocol !== "https:" ||
      candidate.origin !== baseUrl.origin ||
      candidate.username !== "" ||
      candidate.password !== "" ||
      candidate.search ||
      candidate.hash ||
      candidate.pathname === "/"
    ) {
      return fallback.href;
    }

    return candidate.href;
  } catch {
    return fallback.href;
  }
}

function buildSitemap(pages = [], siteUrl = SITE_URL) {
  const baseUrl = new URL(siteUrl);

  if (
    baseUrl.protocol !== "https:" ||
    baseUrl.username !== "" ||
    baseUrl.password !== ""
  ) {
    throw new TypeError("SITEMAP_REQUIRES_HTTPS");
  }

  const entries = [{
    loc: new URL("/", baseUrl).href,
    lastmod: ""
  }];
  const seen = new Set([entries[0].loc]);

  for (const page of pages) {
    if (!page || typeof page.slug !== "string" || !SLUG_PATTERN.test(page.slug) || page.slug === "privacy-policy") {
      continue;
    }

    const loc = getCanonicalUrl(page, baseUrl);

    if (seen.has(loc)) continue;

    seen.add(loc);
    entries.push({
      loc,
      lastmod: getLastModified(page.updated_at)
    });
  }

  const urls = entries.map((entry) => [
    "  <url>",
    `    <loc>${escapeXml(entry.loc)}</loc>`,
    ...(entry.lastmod ? [`    <lastmod>${entry.lastmod}</lastmod>`] : []),
    "  </url>"
  ].join("\n"));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    ""
  ].join("\n");
}

module.exports = { buildSitemap };
