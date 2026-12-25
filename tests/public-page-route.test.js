"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../server/legacy-api/public-page");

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

test("public page route rejects malformed slugs without database access", async () => {
  const res = response();
  await handler({ method: "GET", query: { slug: "bad%20slug" }, headers: {} }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body, "Page not found.");
  assert.equal(res.headers["X-Robots-Tag"], "noindex, nofollow, noarchive");
});

test("public page route rejects missing slugs without database access", async () => {
  const res = response();
  await handler({ method: "GET", query: {}, headers: {} }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body, "Page not found.");
});
