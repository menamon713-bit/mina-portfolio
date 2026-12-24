"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getCanonicalUrl,
  getImageUrl,
  renderMarkdown,
  renderPublicPage
} = require("../api/_lib/public-page");

test("renders published page metadata and content on the server", () => {
  const html = renderPublicPage({
    slug: "about",
    title_ar: "من أنا",
    title_en: "About",
    content_ar: "# نبذة\n\nمحتوى الصفحة",
    content_en: "# About\n\nPage content"
  }, {}, "ar");

  assert.match(html, /<html lang="ar" dir="rtl"/);
  assert.match(html, /<h1 class="public-page-title">من أنا<\/h1>/);
  assert.match(html, /<h2>نبذة<\/h2>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/mina-portfolio-pied\.vercel\.app\/about">/);
  assert.match(html, /<meta name="robots" content="index, follow">/);
});

test("escapes untrusted page titles, content, and metadata", () => {
  const html = renderPublicPage({
    slug: "safe-page",
    title_ar: '<img src=x onerror="alert(1)">',
    content_ar: '<script>alert("x")</script>'
  }, {
    description_ar: '" onmouseover="alert(1)',
    og_image: "https://evil.example/track.png"
  });

  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /evil\.example/);
});

test("allows only exact same-origin canonical page URLs", () => {
  const page = { slug: "about" };

  assert.equal(
    getCanonicalUrl(page, {
      canonical_url: "https://mina-portfolio-pied.vercel.app/about"
    }),
    "https://mina-portfolio-pied.vercel.app/about"
  );

  assert.equal(
    getCanonicalUrl(page, {
      canonical_url: "https://example.com/about"
    }),
    "https://mina-portfolio-pied.vercel.app/about"
  );

  assert.equal(
    getCanonicalUrl(page, {
      canonical_url: "https://mina-portfolio-pied.vercel.app/other"
    }),
    "https://mina-portfolio-pied.vercel.app/about"
  );
});

test("restricts social preview images to the canonical site origin", () => {
  assert.equal(
    getImageUrl("/mina.png"),
    "https://mina-portfolio-pied.vercel.app/mina.png"
  );
  assert.equal(getImageUrl("https://evil.example/image.png"), "");
  assert.equal(getImageUrl("javascript:alert(1)"), "");
});

test("renders only safe HTTPS links from page Markdown", () => {
  const html = renderMarkdown(
    "[safe](https://example.com/path) [unsafe](javascript:alert(1))"
  );

  assert.match(html, /href="https:\/\/example\.com\/path"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /javascript:alert\(1\)/);
});
