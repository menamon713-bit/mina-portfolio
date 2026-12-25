"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../server/legacy-api/admin/content");

function response() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}

test("content endpoint rejects PUT on the default content resource", async () => {
  const res = response();
  await handler({ method: "PUT", query: {}, headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "GET, POST, PATCH, DELETE");
});

test("audit-log resource accepts only GET without consuming write rate limits", async () => {
  const res = response();
  await handler({ method: "POST", query: { resource: "audit-logs" }, headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "GET");
});

test("settings resource accepts only GET and PUT", async () => {
  const res = response();
  await handler({ method: "PATCH", query: { resource: "settings" }, headers: {} }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "GET, PUT");
});

test("unknown content resource is rejected before authentication or database access", async () => {
  const res = response();
  await handler({ method: "GET", query: { resource: "unknown" }, headers: {} }, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.payload, { error: "Invalid resource." });
});
