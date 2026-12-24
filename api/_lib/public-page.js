"use strict";

const SITE_URL = "https://mina-portfolio-pied.vercel.app";
const SLUG_PATTERN = /^[a-z0-9_-]{1,100}$/i;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderInline(value) {
  const input = String(value ?? "");
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\))/g;
  let output = "";
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(input)) !== null) {
    output += escapeHtml(input.slice(lastIndex, match.index));
    const token = match[0];

    if (token.startsWith("**")) {
      output += "<strong>" + escapeHtml(token.slice(2, -2)) + "</strong>";
    } else if (token.startsWith("*")) {
      output += "<em>" + escapeHtml(token.slice(1, -1)) + "</em>";
    } else {
      try {
        const url = new URL(match[3]);
        if (url.protocol === "https:" && !url.username && !url.password) {
          output += '<a href="' + escapeHtml(url.href) +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(match[2]) + "</a>";
        } else {
          output += escapeHtml(token);
        }
      } catch {
        output += escapeHtml(token);
      }
    }

    lastIndex = pattern.lastIndex;
  }

  output += escapeHtml(input.slice(lastIndex));
  return output;
}

function renderMarkdown(rawContent) {
  const content = String(rawContent ?? "").slice(0, 30000);
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = [];
  let listType = "";

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push("<p>" + renderInline(paragraph.join(" ").trim()) + "</p>");
    paragraph = [];
  }

  function flushList() {
    if (!list.length) return;
    blocks.push("<" + listType + ">" +
      list.map(item => "<li>" + renderInline(item) + "</li>").join("") +
      "</" + listType + ">");
    list = [];
    listType = "";
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length + 1;
      blocks.push("<h" + level + ">" + renderInline(heading[2]) +
        "</h" + level + ">");
      continue;
    }

    const unordered = line.match(/^[-*]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const nextType = ordered ? "ol" : "ul";
      if (list.length && listType !== nextType) flushList();
      listType = nextType;
      list.push((unordered || ordered)[1]);
      continue;
    }

    if (line.startsWith(">")) {
      flushParagraph();
      flushList();
      blocks.push("<blockquote>" +
        renderInline(line.replace(/^>\s?/, "")) +
        "</blockquote>");
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks.join("\n");
}

function getCanonicalUrl(page, seo, siteUrl = SITE_URL) {
  const base = new URL(siteUrl);
  const slug = String(page?.slug ?? "").toLowerCase();

  if (!SLUG_PATTERN.test(slug)) {
    throw new TypeError("PUBLIC_PAGE_INVALID_SLUG");
  }

  const fallback = new URL("/" + encodeURIComponent(slug), base).href;
  const supplied = typeof seo?.canonical_url === "string"
    ? seo.canonical_url.trim()
    : "";

  if (!supplied) return fallback;

  try {
    const candidate = new URL(supplied, base);
    const expectedPath = "/" + encodeURIComponent(slug);

    if (
      candidate.protocol === "https:" &&
      candidate.origin === base.origin &&
      !candidate.username &&
      !candidate.password &&
      !candidate.search &&
      !candidate.hash &&
      candidate.pathname === expectedPath
    ) {
      return candidate.href;
    }
  } catch {
    // Keep the route-derived canonical URL.
  }

  return fallback;
}

function getImageUrl(value, siteUrl = SITE_URL) {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const base = new URL(siteUrl);
    const image = new URL(value.trim(), base);

    if (
      image.protocol !== "https:" ||
      image.origin !== base.origin ||
      image.username ||
      image.password
    ) {
      return "";
    }

    return image.href;
  } catch {
    return "";
  }
}

function renderPublicPage(page, seo = {}, language = "ar") {
  if (!page || typeof page !== "object") {
    throw new TypeError("PUBLIC_PAGE_INVALID_RECORD");
  }

  const english = language === "en";
  const lang = english ? "en" : "ar";
  const direction = english ? "ltr" : "rtl";
  const slug = String(page.slug ?? "").toLowerCase();

  if (!SLUG_PATTERN.test(slug)) {
    throw new TypeError("PUBLIC_PAGE_INVALID_SLUG");
  }

  const title = String(
    (english ? seo.title_en : seo.title_ar) ||
    (english ? page.title_en : page.title_ar) ||
    page.title_ar ||
    page.title_en ||
    slug
  ).trim();

  const rawContent = String(
    (english ? page.content_en : page.content_ar) ||
    page.content_ar ||
    page.content_en ||
    ""
  );

  const description = String(
    (english ? seo.description_en : seo.description_ar) ||
    rawContent.replace(/[#*_>\[\]()]/g, " ").replace(/\s+/g, " ").trim().slice(0, 155) ||
    title
  ).trim();

  const keywords = String(
    (english ? seo.keywords_en : seo.keywords_ar) || ""
  ).trim();

  const canonical = getCanonicalUrl(page, seo);
  const image = getImageUrl(seo.og_image);
  const languageUrl = "/" + encodeURIComponent(slug) +
    (english ? "?lang=ar" : "?lang=en");
  const languageLabel = english ? "العربية" : "English";
  const homeLabel = english ? "Back to Home" : "العودة للرئيسية";
  const siteName = "M.A.S.H CYVEX";

  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url: canonical,
    inLanguage: lang
  }).replace(/</g, "\\u003c");

  const html = [
    "<!doctype html>",
    '<html lang="' + lang + '" dir="' + direction + '" data-theme="dark">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    "  <title>" + escapeHtml(title) + " | " + siteName + "</title>",
    '  <meta name="description" content="' + escapeHtml(description) + '">',
    '  <meta name="robots" content="index, follow">',
    '  <meta name="googlebot" content="index, follow">',
    keywords ? '  <meta name="keywords" content="' + escapeHtml(keywords) + '">' : "",
    '  <link rel="canonical" href="' + escapeHtml(canonical) + '">',
    '  <link rel="stylesheet" href="/style.css?v=25">',
    '  <meta name="theme-color" content="#08090B">',
    '  <meta property="og:type" content="article">',
    '  <meta property="og:site_name" content="' + siteName + '">',
    '  <meta property="og:title" content="' + escapeHtml(title) + '">',
    '  <meta property="og:description" content="' + escapeHtml(description) + '">',
    '  <meta property="og:url" content="' + escapeHtml(canonical) + '">',
    image ? '  <meta property="og:image" content="' + escapeHtml(image) + '">' : "",
    '  <meta name="twitter:card" content="' + (image ? "summary_large_image" : "summary") + '">',
    '  <meta name="twitter:title" content="' + escapeHtml(title) + '">',
    '  <meta name="twitter:description" content="' + escapeHtml(description) + '">',
    image ? '  <meta name="twitter:image" content="' + escapeHtml(image) + '">' : "",
    '  <script type="application/ld+json">' + structuredData + "</script>",
    "</head>",
    "<body>",
    '  <header class="topbar">',
    '    <a href="/" class="topbar-logo">M.A.S.H <span>CYVEX</span></a>',
    '    <a href="' + escapeHtml(languageUrl) + '" class="language-btn">' + languageLabel + "</a>",
    "  </header>",
    '  <main class="public-page-container" dir="' + direction + '">',
    '    <header class="public-page-header">',
    '      <span class="public-page-kicker">' + siteName + "</span>",
    '      <h1 class="public-page-title">' + escapeHtml(title) + "</h1>",
    "    </header>",
    '    <article class="public-page-content">' + renderMarkdown(rawContent) + "</article>",
    '    <footer class="public-page-footer">',
    '      <a href="/" class="public-page-back">' + homeLabel + "</a>",
    "    </footer>",
    "  </main>",
    "</body>",
    "</html>"
  ].filter(Boolean);

  return html.join("\n");
}

module.exports = {
  escapeHtml,
  renderInline,
  renderMarkdown,
  getCanonicalUrl,
  getImageUrl,
  renderPublicPage
};
