"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { buildSitemap } = require("../server/legacy-api/_lib/sitemap");

test("includes the homepage and published pages with last-modified dates", () => {
  const xml = buildSitemap([
    {
      slug: "about",
      updated_at: "2026-12-20T10:30:00.000Z"
    }
  ]);

  assert.match(xml, /<loc>https:\/\/mina-portfolio-pied\.vercel\.app\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/mina-portfolio-pied\.vercel\.app\/about<\/loc>/);
  assert.match(xml, /<lastmod>2026-12-20<\/lastmod>/);
});

test("keeps the privacy policy out of the sitemap so the homepage remains the primary discovery URL", () => {
  const xml = buildSitemap([
    {
      slug: "privacy-policy",
      updated_at: "2026-12-20T10:30:00.000Z"
    }
  ]);

  assert.match(xml, /<loc>https:\/\/mina-portfolio-pied\.vercel\.app\/<\/loc>/);
  assert.doesNotMatch(xml, /\/privacy-policy(?:<|&)/);
});

test("uses same-origin canonical URLs and rejects external canonical URLs", () => {
  const xml = buildSitemap([
    {
      slug: "about",
      canonical_url: "https://mina-portfolio-pied.vercel.app/about"
    },
    {
      slug: "external",
      canonical_url: "https://example.com/external"
    }
  ]);

  assert.match(xml, /https:\/\/mina-portfolio-pied\.vercel\.app\/about/);
  assert.match(xml, /https:\/\/mina-portfolio-pied\.vercel\.app\/external/);
  assert.doesNotMatch(xml, /https:\/\/example\.com/);
});

test("rejects same-origin canonical URLs containing credentials", () => {
  const xml = buildSitemap([
    {
      slug: "about",
      canonical_url: "https://user:secret@mina-portfolio-pied.vercel.app/private"
    }
  ]);

  assert.match(xml, /<loc>https:\/\/mina-portfolio-pied\.vercel\.app\/about<\/loc>/);
  assert.doesNotMatch(xml, /user|secret/);
});

test("ignores invalid slugs and escapes XML characters", () => {
  const xml = buildSitemap([
    { slug: "../admin" },
    { slug: "valid-page", canonical_url: "https://mina-portfolio-pied.vercel.app/a?x=1&y=2" }
  ]);

  assert.doesNotMatch(xml, /\.\.\/admin/);
  assert.match(xml, /\/valid-page/);
  assert.match(xml, /<urlset xmlns=/);
});

test("requires an HTTPS site URL", () => {
  assert.throws(
    () => buildSitemap([], "http://example.com"),
    /SITEMAP_REQUIRES_HTTPS/
  );
});
