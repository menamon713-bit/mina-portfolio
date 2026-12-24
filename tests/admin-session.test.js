"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const auth = require("../api/_lib/admin-auth");
const handler = require("../api/admin/session");

function createResponse() {
  const headers = new Map();
  return {
    statusCode: 200,
    body: undefined,
    headers,
    setHeader(name, value) { headers.set(name, value); },
    getHeader(name) { return headers.get(name); },
    status(code) { this.statusCode = code; return this; },
    send(body) { this.body = body; return this; },
    json(body) { this.body = body; return this; },
    end() { return this; }
  };
}

test("dashboard request without a valid session redirects to admin login", async () => {
  const res = createResponse();
  await handler({
    method: "GET",
    query: { view: "dashboard" },
    headers: {}
  }, res);

  assert.equal(res.statusCode, 302);
  assert.equal(res.getHeader("Location"), "/admin.html");
  assert.equal(res.body, undefined);
});

test("dashboard is served only after a valid non-revoked session", async () => {
  process.env.ADMIN_SESSION_SECRET = "test-only-secret-with-at-least-32-bytes";
  delete process.env.ADMIN_SESSION_VERSION;
  process.env.KV_REST_API_URL = "https://redis.example.test";
  process.env.KV_REST_API_TOKEN = "test-only-token";

  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    async json() { return { result: null }; }
  });

  try {
    const token = auth.createSession();
    const res = createResponse();

    await handler({
      method: "GET",
      query: { view: "dashboard" },
      headers: {
        cookie: "mash_admin_dashboard=" + token
      }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.getHeader("Content-Type"), /^text\/html/);
    assert.match(res.getHeader("Cache-Control"), /no-store/);
    assert.match(res.body, /Admin Control Panel/);
    assert.doesNotMatch(res.body, /ADMIN_PASSWORD_HASH|ADMIN_SESSION_VERSION/);
  } finally {
    global.fetch = originalFetch;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
  }
});


test("logout remains available through the consolidated session function", async () => {
  process.env.ADMIN_SESSION_SECRET = "test-only-secret-with-at-least-32-bytes";
  delete process.env.ADMIN_SESSION_VERSION;
  process.env.ADMIN_ALLOWED_ORIGIN = "https://mina-portfolio-pied.vercel.app";
  process.env.KV_REST_API_URL = "https://redis.example.test";
  process.env.KV_REST_API_TOKEN = "test-only-token";

  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    async json() { return { result: 1 }; }
  });

  try {
    const token = auth.createSession();
    const res = createResponse();

    await handler({
      method: "POST",
      query: { view: "logout" },
      headers: {
        cookie: "mash_admin_session=" + token,
        origin: "https://mina-portfolio-pied.vercel.app",
        "sec-fetch-site": "same-origin"
      }
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { success: true });
    const cookies = res.getHeader("Set-Cookie");
    assert.equal(cookies.length, 2);
    assert.match(cookies[0], /mash_admin_session=.*Max-Age=0/);
    assert.match(cookies[1], /mash_admin_dashboard=.*Max-Age=0/);
  } finally {
    global.fetch = originalFetch;
    delete process.env.ADMIN_ALLOWED_ORIGIN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
  }
});
