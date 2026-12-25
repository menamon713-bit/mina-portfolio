"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { getClientKey, normalizeIP } = require("../server/legacy-api/_lib/client-ip");

test("normalizes IPv4 addresses consistently", () => {
  assert.equal(normalizeIP("192.0.2.10"), "192.0.2.10");
  assert.equal(normalizeIP("192.000.002.010"), null);
});

test("groups IPv6 addresses by /64", () => {
  assert.equal(
    normalizeIP("2001:db8:abcd:12::1"),
    "2001:0db8:abcd:0012::/64"
  );
  assert.equal(
    normalizeIP("2001:db8:abcd:12::ffff"),
    "2001:0db8:abcd:0012::/64"
  );
});

test("normalizes IPv4-mapped IPv6", () => {
  assert.equal(normalizeIP("::ffff:192.0.2.10"), "192.0.2.10");
});

test("uses only Vercel's documented x-forwarded-for header", () => {
  assert.equal(
    getClientKey({ headers: { "x-forwarded-for": "203.0.113.9" } }),
    "ip:203.0.113.9"
  );
  assert.equal(
    getClientKey({
      headers: {
        "x-forwarded-for": "203.0.113.9",
        "x-real-ip": "198.51.100.2"
      }
    }),
    "ip:203.0.113.9"
  );
  assert.equal(
    getClientKey({
      headers: {
        "x-forwarded-for": "not-an-ip",
        "x-real-ip": "203.0.113.9"
      }
    }),
    null
  );
});

test("fails closed for missing, chained, malformed, or oversized headers", () => {
  assert.equal(getClientKey({ headers: {} }), null);
  assert.equal(
    getClientKey({ headers: { "x-forwarded-for": "203.0.113.1, 10.0.0.1" } }),
    null
  );
  assert.equal(
    getClientKey({ headers: { "x-forwarded-for": "203.0.113.1\r\n" } }),
    null
  );
  assert.equal(
    getClientKey({ headers: { "x-forwarded-for": "a".repeat(1025) } }),
    null
  );
  assert.equal(normalizeIP("999.1.1.1"), null);
  assert.equal(normalizeIP("fe80::1%eth0"), null);
});
