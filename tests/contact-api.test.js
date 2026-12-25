"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const contactHandler = require("../server/legacy-api/contact");

function createResponse() {
  return {
    headers: {},
    statusCode: 200,
    payload: null,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    }
  };
}

function validRequest(overrides = {}) {
  return {
    method: "POST",
    headers: {
      origin: "https://mina-portfolio-pied.vercel.app",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.9",
      ...overrides
    },
    body: {
      name: "Test User",
      email: "test@example.com",
      phone: "+201000000000",
      subject: "Test",
      message: "This is a valid test message."
    }
  };
}

test("contact endpoint rejects cross-origin requests", async () => {
  process.env.ADMIN_ALLOWED_ORIGIN = "https://mina-portfolio-pied.vercel.app";
  const response = createResponse();

  await contactHandler(
    validRequest({ origin: "https://attacker.example", "sec-fetch-site": "cross-site" }),
    response
  );

  assert.equal(response.statusCode, 403);
  assert.equal(response.payload.error, "Forbidden origin.");
});

test("contact endpoint rejects proxy chains instead of trusting the first address", async () => {
  process.env.ADMIN_ALLOWED_ORIGIN = "https://mina-portfolio-pied.vercel.app";
  const response = createResponse();

  await contactHandler(
    validRequest({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }),
    response
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.payload.error, "Invalid client address.");
});

test("contact endpoint rejects unsupported methods", async () => {
  const response = createResponse();

  await contactHandler(
    { method: "GET", headers: {}, body: undefined },
    response
  );

  assert.equal(response.statusCode, 405);
  assert.equal(response.headers.Allow, "POST");
});
