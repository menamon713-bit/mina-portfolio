"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const auth = require("../api/_lib/admin-auth");

test("creates a signed MFA session and rejects tampering", () => {
  process.env.ADMIN_SESSION_SECRET = "test-only-secret-with-at-least-32-bytes";
  delete process.env.ADMIN_SESSION_VERSION;

  const token = auth.createSession();
  assert.equal(auth.verifySession(token), true);

  const [payload, signature] = token.split(".");
  const replacement = signature[0] === "A" ? "B" : "A";
  assert.equal(
    auth.verifySession(payload + "." + replacement + signature.slice(1)),
    false
  );
  assert.equal(auth.verifySession(token + ".extra"), false);
  assert.equal(auth.verifySession("not-a-token"), false);
});

test("requires the exact configured HTTPS origin", () => {
  process.env.ADMIN_ALLOWED_ORIGIN = "https://mina-portfolio-pied.vercel.app";

  assert.equal(
    auth.checkSameOrigin({
      headers: {
        origin: "https://mina-portfolio-pied.vercel.app",
        "sec-fetch-site": "same-origin"
      }
    }),
    true
  );

  assert.equal(
    auth.checkSameOrigin({
      headers: {
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site"
      }
    }),
    false
  );

  assert.equal(
    auth.checkSameOrigin({
      headers: {
        origin: "http://mina-portfolio-pied.vercel.app"
      }
    }),
    false
  );

  assert.equal(
    auth.checkSameOrigin({
      headers: {
        origin: "https://mina-portfolio-pied.vercel.app",
        "sec-fetch-site": "same-site"
      }
    }),
    false
  );
});


test("scopes dashboard session cookie to the dashboard path", () => {
  process.env.ADMIN_SESSION_SECRET = "test-only-secret-with-at-least-32-bytes";
  delete process.env.ADMIN_SESSION_VERSION;

  const token = auth.createSession();
  const headers = new Map();
  const res = {
    getHeader(name) { return headers.get(name); },
    setHeader(name, value) { headers.set(name, value); }
  };

  auth.setSessionCookie(res, token);
  const cookies = headers.get("Set-Cookie");
  assert.ok(Array.isArray(cookies));
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /^mash_admin_session=/);
  assert.match(cookies[0], /Path=\/api\/admin/);
  assert.match(cookies[1], /^mash_admin_dashboard=/);
  assert.match(cookies[1], /Path=\/dashboard\.html/);
  assert.match(cookies[1], /HttpOnly; Secure; SameSite=Strict/);

  const req = {
    headers: {
      cookie: cookies.map((cookie) => cookie.split(";")[0]).join("; ")
    }
  };

  assert.equal(auth.getCookie(req), token);
  assert.equal(auth.getDashboardCookie(req), token);
});

test("clears both admin session cookies on logout", () => {
  const headers = new Map();
  const res = {
    getHeader(name) { return headers.get(name); },
    setHeader(name, value) { headers.set(name, value); }
  };

  auth.clearSessionCookie(res);
  const cookies = headers.get("Set-Cookie");
  assert.ok(Array.isArray(cookies));
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /mash_admin_session=.*Max-Age=0/);
  assert.match(cookies[1], /mash_admin_dashboard=.*Path=\/dashboard\.html; Max-Age=0/);
});
