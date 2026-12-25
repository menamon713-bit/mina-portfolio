"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const limiter = require("../server/legacy-api/_lib/rate-limit");

function configureFetch(handler) {
  const originalFetch = global.fetch;
  const previousUrl = process.env.KV_REST_API_URL;
  const previousToken = process.env.KV_REST_API_TOKEN;

  process.env.KV_REST_API_URL = "https://kv.example.test";
  process.env.KV_REST_API_TOKEN = "test-token";
  global.fetch = handler;

  return () => {
    global.fetch = originalFetch;
    if (previousUrl === undefined) delete process.env.KV_REST_API_URL;
    else process.env.KV_REST_API_URL = previousUrl;
    if (previousToken === undefined) delete process.env.KV_REST_API_TOKEN;
    else process.env.KV_REST_API_TOKEN = previousToken;
  };
}

test("consume uses one atomic Redis script and validates its result", async () => {
  let requestBody;
  const restore = configureFetch(async (_url, options) => {
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ result: [1, 4, 55] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  });

  try {
    const result = await limiter.consume("mash:test:ip", 600, 5);
    assert.deepEqual(result, { allowed: true, count: 4, retryAfter: 55 });
    assert.equal(requestBody[0], "EVAL");
  } finally {
    restore();
  }
});

test("claimOnce returns false when another request already claimed the key", async () => {
  const restore = configureFetch(async () =>
    new Response(JSON.stringify({ result: null }), {
      status: 200,
      headers: { "content-type": "application/json" }
    })
  );

  try {
    assert.equal(await limiter.claimOnce("mash:test:nonce", 120), false);
  } finally {
    restore();
  }
});

test("rate limiting fails closed when its service is unavailable", async () => {
  const restore = configureFetch(async () =>
    new Response("unavailable", { status: 503 })
  );

  try {
    await assert.rejects(
      limiter.consume("mash:test:ip", 600, 5),
      /RATE_LIMIT_SERVICE_ERROR/
    );
  } finally {
    restore();
  }
});

test("rejects malformed keys and invalid limits before network access", async () => {
  const restore = configureFetch(async () => {
    throw new Error("fetch must not be called");
  });

  try {
    await assert.rejects(
      limiter.consume("bad key", 600, 5),
      /RATE_LIMIT_INVALID_KEY/
    );
    await assert.rejects(
      limiter.consume("mash:test:ip", 600, 0),
      /RATE_LIMIT_INVALID_LIMIT/
    );
  } finally {
    restore();
  }
});
