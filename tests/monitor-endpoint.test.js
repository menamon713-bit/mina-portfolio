"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

function withEnv(values, callback) {
  const previous = new Map();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return Promise.resolve().then(callback).finally(() => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

function loadFresh(relativePath, mocks) {
  const filename = path.join(repoRoot, relativePath);
  delete require.cache[filename];
  const originalLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (parent && parent.filename === filename &&
        Object.prototype.hasOwnProperty.call(mocks, request)) {
      return mocks[request];
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    return require(filename);
  } finally {
    Module._load = originalLoad;
  }
}

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; },
    send(value) { this.payload = value; return this; }
  };
}

const secret = "monitor_test_secret_0123456789_ABCDEFG";

function loadHandler(state) {
  return loadFresh("server/legacy-api/health.js", {
    "./_lib/client-ip": { getClientKey() { return "ip:203.0.113.1"; } },
    "./_lib/rate-limit": {
      async consume() { return { allowed: true, count: 1, retryAfter: 1 }; }
    },
    "./_lib/telegram-monitor": async function () {},
    "./_lib/sitemap": { buildSitemap() { return "<urlset></urlset>"; } },
    "./_lib/uptime-monitor": {
      async runUptimeMonitor() {
        state.runs += 1;
        return state.monitorResult || { ok: true, recovered: false };
      },
      async sendMonitorTestNotifications() {
        state.testRuns = (state.testRuns || 0) + 1;
        return { ok: true, messagesSent: 2 };
      }
    },
    "@neondatabase/serverless": { neon() { throw new Error("unexpected DB use"); } }
  });
}

test("monitor endpoint rejects missing and incorrect authorization without running checks", async () => {
  await withEnv({ MONITOR_CRON_SECRET: secret }, async () => {
    const state = { runs: 0 };
    const handler = loadHandler(state);
    for (const authorization of [undefined, "Bearer wrong"]) {
      const req = { method: "GET", query: { resource: "monitor" }, headers: { authorization } };
      const res = makeResponse();
      await handler(req, res);
      assert.equal(res.statusCode, 403);
    }
    assert.equal(state.runs, 0);
  });
});

test("monitor endpoint accepts the configured secret and returns monitor result", async () => {
  await withEnv({ MONITOR_CRON_SECRET: secret }, async () => {
    const state = { runs: 0 };
    const handler = loadHandler(state);
    const req = {
      method: "GET",
      query: { resource: "monitor" },
      headers: { authorization: "Bearer " + secret }
    };
    const res = makeResponse();
    await handler(req, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.payload, {
      success: true,
      monitor: { ok: true, recovered: false }
    });
    assert.equal(res.headers["Cache-Control"], "no-store, max-age=0");
    assert.equal(state.runs, 1);
  });
});

test("monitor endpoint returns HTTP 503 when checks detect an unhealthy service", async () => {
  await withEnv({ MONITOR_CRON_SECRET: secret }, async () => {
    const state = { runs: 0, monitorResult: { ok: false, alertSent: true, website: { ok: false, status: 503 }, database: { ok: true } } };
    const handler = loadHandler(state);
    const req = {
      method: "GET",
      query: { resource: "monitor" },
      headers: { authorization: "Bearer " + secret }
    };
    const res = makeResponse();
    await handler(req, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.payload.success, false);
    assert.equal(res.payload.monitor.ok, false);
    assert.equal(state.runs, 1);
  });
});


test("authenticated Telegram test sends diagnostic notifications without running health checks", async () => {
  await withEnv({ MONITOR_CRON_SECRET: secret }, async () => {
    const state = { runs: 0, testRuns: 0 };
    const handler = loadHandler(state);
    const req = {
      method: "GET",
      query: { resource: "monitor", test: "telegram" },
      headers: { authorization: "Bearer " + secret }
    };
    const res = makeResponse();
    await handler(req, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.payload, {
      success: true,
      test: { ok: true, messagesSent: 2 }
    });
    assert.equal(state.runs, 0);
    assert.equal(state.testRuns, 1);
  });
});

test("monitor endpoint rejects non-GET requests", async () => {
  await withEnv({ MONITOR_CRON_SECRET: secret }, async () => {
    const state = { runs: 0 };
    const handler = loadHandler(state);
    const req = {
      method: "POST",
      query: { resource: "monitor" },
      headers: { authorization: "Bearer " + secret }
    };
    const res = makeResponse();
    await handler(req, res);
    assert.equal(res.statusCode, 405);
    assert.equal(res.headers.Allow, "GET");
    assert.equal(state.runs, 0);
  });
});
