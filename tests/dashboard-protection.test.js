"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const config = JSON.parse(
  fs.readFileSync(path.join(root, "vercel.json"), "utf8")
);

test("dashboard HTML is not published from the static project root", () => {
  assert.equal(fs.existsSync(path.join(root, "dashboard.html")), false);
  assert.equal(
    fs.existsSync(path.join(root, "api", "_lib", "private", "dashboard.html")),
    true
  );
});

test("dashboard URL is rewritten to the existing authenticated session function", () => {
  const route = config.rewrites.find((item) => item.source === "/dashboard.html");
  assert.deepEqual(route, {
    source: "/dashboard.html",
    destination: "/api/admin/session?view=dashboard"
  });
  assert.equal(
    config.functions["api/admin/session.js"].includeFiles,
    "api/_lib/private/dashboard.html"
  );
});

test("API route count stays within the Hobby plan function limit", () => {
  const apiRoot = path.join(root, "api");
  const adminRoot = path.join(apiRoot, "admin");
  const count = fs.readdirSync(apiRoot).filter((name) => name.endsWith(".js")).length +
    fs.readdirSync(adminRoot).filter((name) => name.endsWith(".js")).length;
  assert.equal(count, 12);
});

test("private dashboard markup does not disclose environment variable names", () => {
  const html = fs.readFileSync(
    path.join(root, "api", "_lib", "private", "dashboard.html"),
    "utf8"
  );
  assert.doesNotMatch(html, /ADMIN_PASSWORD_HASH|ADMIN_SESSION_VERSION/);
});

test("custom 404 page exists and file-like paths are not rewritten to the portfolio shell", () => {
  const html = fs.readFileSync(path.join(root, "404.html"), "utf8");
  assert.match(html, /الصفحة غير موجودة/);
  assert.match(html, /name="robots" content="noindex, nofollow, noarchive"/);
  assert.equal(
    config.rewrites.some((item) =>
      item.destination === "/index.html" ||
      item.destination === "/"
    ),
    false
  );
});
