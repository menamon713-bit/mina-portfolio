"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const layout = fs.readFileSync(path.join(root, "app", "layout.tsx"), "utf8");
const page = fs.readFileSync(path.join(root, "app", "page.tsx"), "utf8");
const legacy = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
const proxy = fs.readFileSync(path.join(root, "proxy.ts"), "utf8");
const publicData = fs.readFileSync(path.join(root, "public", "public-data.js"), "utf8");
const publicPages = fs.readFileSync(path.join(root, "public", "public-pages.js"), "utf8");

test("Next.js home route renders the preserved legacy document body", () => {
  assert.ok(page.includes('"public", "index.html"'));
  assert.ok(page.includes("legacyHtml.match"));
  assert.match(page, /force-dynamic/);
  assert.match(legacy, /id="mainContent"/);
  assert.match(legacy, /id="contactForm"/);
  assert.match(legacy, /id="sidebar"/);
  assert.match(legacy, /id="projects"/);
});

test("the original client features are loaded by the App Router layout", () => {
  for (const script of [
    "script.js?v=23",
    "chatbot.js?v=6",
    "public-data.js?v=9",
    "public-pages.js?v=3",
    "contact.js?v=7"
  ]) {
    assert.ok(layout.includes(script), `missing client script: ${script}`);
  }
  assert.ok(layout.includes('/style.css?v=30'));
  assert.doesNotMatch(layout, /strategy="beforeInteractive"/);
  for (const script of [
    "script.js?v=23",
    "chatbot.js?v=6",
    "public-data.js?v=9",
    "public-pages.js?v=3",
    "contact.js?v=7"
  ]) {
    assert.ok(
      layout.includes(`<Script src="/${script}" strategy="afterInteractive" />`),
      `client script must run after the DOM is interactive: ${script}`
    );
  }
});")}" strategy="afterInteractive" />`));
  }
});

test("database-backed browser modules initialize correctly after DOM readiness", () => {
  assert.ok(publicData.includes('if (document.readyState === "loading")'));
  assert.ok(publicPages.includes('if (document.readyState === "loading")'));
  assert.ok(publicData.includes('$("#languageToggle")?.addEventListener'));
  assert.ok(publicPages.includes('$("#languageToggle")?.addEventListener'));
});

test("CSP blocks inline scripts while permitting the existing dynamic CSS values", () => {
  assert.match(proxy, /script-src-attr 'none'/);
  assert.match(proxy, /style-src-attr 'unsafe-inline'/);
  assert.match(proxy, /default-src 'none'/);
  assert.match(proxy, /frame-ancestors 'none'/);
  assert.match(proxy, /form-action 'self'/);
});

test("deployment runtime matches Vercel's supported Node.js LTS runtime", () => {
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(packageJson.engines.node, "24.x");
});

test("legacy root index is no longer a competing static homepage", () => {
  assert.equal(fs.existsSync(path.join(root, "index.html")), false);
});
