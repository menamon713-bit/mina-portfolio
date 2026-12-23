"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const config = require("../vercel.json");

test("API responses are not cached or indexed by search engines", () => {
  const apiRule = config.headers.find(
    rule => rule.source === "/api/(.*)"
  );

  assert.ok(apiRule, "missing API security header rule");

  const headers = Object.fromEntries(
    apiRule.headers.map(header => [header.key.toLowerCase(), header.value])
  );

  assert.match(headers["cache-control"], /no-store/i);
  assert.match(headers["cache-control"], /must-revalidate/i);
  assert.match(headers["x-robots-tag"], /noindex/i);
  assert.match(headers["x-content-type-options"], /nosniff/i);
});

test("admin pages are excluded from indexing", () => {
  const rule = config.headers.find(
    item => item.source === "/(admin|dashboard)\\\\.html"
  );

  assert.ok(rule, "missing admin-page security header rule");

  const robots = rule.headers.find(
    header => header.key.toLowerCase() === "x-robots-tag"
  );

  assert.ok(robots);
  assert.match(robots.value, /noindex/i);

  const routePattern = new RegExp(
    "^" + rule.source.replace(/\\\\/g, "\\\\").replace(/\\(([^)]+)\\)/g, "(?:$1)") + "$"
  );

  assert.equal(routePattern.test("/admin.html"), true);
  assert.equal(routePattern.test("/dashboard.html"), true);
});
