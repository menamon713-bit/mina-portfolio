"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/public-page");
const {
  classifyProbe,
  sendDecoy404,
  DECOY_404_HTML
} = require("../api/_lib/deception");

function response() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    send(value) { this.body = value; return this; }
  };
}

test("public page route rejects unsupported methods", async () => {
  const res = response();
  await handler({ method: "POST", query: {}, headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "GET");
  assert.equal(res.headers["X-Robots-Tag"], "noindex, nofollow, noarchive");
});

test("public page route returns a noindex decoy 404 for malformed slugs", async () => {
  const res = response();
  await handler({ method: "GET", query: { slug: "bad%20slug" }, headers: {} }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body, DECOY_404_HTML);
  assert.equal(res.headers["X-Robots-Tag"], "noindex, nofollow, noarchive");
  assert.equal(res.headers["Cache-Control"], "no-store, max-age=0");
  assert.match(res.headers["Content-Type"], /^text\/html; charset=utf-8$/);
});

test("public page route returns a noindex decoy 404 for missing slugs", async () => {
  const res = response();
  await handler({ method: "GET", query: {}, headers: {} }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body, DECOY_404_HTML);
  assert.equal(res.headers["X-Robots-Tag"], "noindex, nofollow, noarchive");
});

test("decoy response does not reflect attacker-controlled input", () => {
  const res = response();
  sendDecoy404(res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body, DECOY_404_HTML);
  assert.doesNotMatch(res.body, /<script|onerror=|onload=/i);
});

test("probe classifier identifies suspicious resource categories", () => {
  assert.equal(classifyProbe(".env"), "hidden-resource");
  assert.equal(classifyProbe("legacy.php"), "legacy-or-backup-resource");
  assert.equal(classifyProbe("admin-panel"), "administrative-surface");
  assert.equal(classifyProbe("private-archive"), "sensitive-resource-name");
});

test("probe classifier ignores ordinary portfolio slugs", () => {
  assert.equal(classifyProbe("about-me"), null);
  assert.equal(classifyProbe("featured-projects"), null);
  assert.equal(classifyProbe("contact"), null);
  assert.equal(classifyProbe(""), null);
  assert.equal(classifyProbe(null), null);
  assert.equal(classifyProbe("x".repeat(101)), null);
  assert.equal(classifyProbe("nested/path"), null);
});
