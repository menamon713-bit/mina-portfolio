"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, validatePasswordLength } = require("../tools/hash-password");

test("password hash helper matches the admin login length policy", () => {
  assert.equal(validatePasswordLength("a".repeat(13)), false);
  assert.equal(validatePasswordLength("a".repeat(14)), true);
  assert.equal(validatePasswordLength("a".repeat(512)), true);
  assert.equal(validatePasswordLength("a".repeat(513)), false);
  assert.equal(validatePasswordLength(null), false);
});

test("password hash helper refuses values outside the login policy", () => {
  assert.throws(() => hashPassword("short"), {
    name: "RangeError",
    message: "PASSWORD_LENGTH_INVALID"
  });
});
