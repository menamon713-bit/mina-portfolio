"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const filename = path.resolve(__dirname, "../server/legacy-api/_lib/uptime-monitor.js");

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

function loadMonitor(state) {
  delete require.cache[filename];
  const originalLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (parent && parent.filename === filename && request === "./rate-limit") {
      return {
        async peek() { return state.incident ? 1 : 0; },
        async claimOnce() {
          if (state.incident) return false;
          state.incident = true;
          return true;
        },
        async reset() { state.incident = false; }
      };
    }
    if (parent && parent.filename === filename && request === "@neondatabase/serverless") {
      return { neon() { return { async query() {
        if (state.databaseError) throw new Error("TEST_DATABASE_UNAVAILABLE");
        return [state.databaseRow];
      } }; } };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    const exports = require(filename);
    const run = exports.runUptimeMonitor;
    run.sendMonitorTestNotifications = exports.sendMonitorTestNotifications;
    return run;
  } finally {
    Module._load = originalLoad;
  }
}

const env = {
  DATABASE_URL: "postgres://test.invalid/database",
  SITE_BASE_URL: "https://monitor-test.example",
  TELEGRAM_BOT_TOKEN: "123456:abcdefghijklmnopqrstuvwxyzABCDE",
  TELEGRAM_CHAT_IDS: "8751045482"
};

function healthyRow() {
  return {
    database_role: "mash_app_runtime",
    check_result: 1,
    visible_projects: 6,
    published_pages: 1
  };
}

function okResponse(status = 200, body = { ok: true }) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return body; }
  };
}

test("healthy monitor run does not send a Telegram alert", async () => {
  await withEnv(env, async () => {
    const state = { incident: false, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    let calls = 0;
    global.fetch = async () => { calls += 1; return okResponse(); };
    try {
      const result = await run();
      assert.equal(result.ok, true);
      assert.equal(result.recovered, false);
      assert.equal(calls, 1);
      assert.equal(state.incident, false);
    } finally { global.fetch = originalFetch; }
  });
});

test("first unhealthy run sends one alert and repeated runs are deduplicated", async () => {
  await withEnv(env, async () => {
    const state = { incident: false, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    let telegramSends = 0;
    global.fetch = async (url) => {
      if (String(url).startsWith("https://monitor-test.example/")) return okResponse(503);
      telegramSends += 1;
      return okResponse(200, { ok: true });
    };
    try {
      const first = await run();
      const second = await run();
      assert.equal(first.ok, false);
      assert.equal(first.alertSent, true);
      assert.equal(second.ok, false);
      assert.equal(second.alertSent, false);
      assert.equal(telegramSends, 1);
      assert.equal(state.incident, true);
    } finally { global.fetch = originalFetch; }
  });
});

test("healthy run sends recovery notification and clears the incident", async () => {
  await withEnv(env, async () => {
    const state = { incident: true, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    let telegramSends = 0;
    global.fetch = async (url) => {
      if (String(url).startsWith("https://monitor-test.example/")) return okResponse(200);
      telegramSends += 1;
      return okResponse(200, { ok: true });
    };
    try {
      const result = await run();
      assert.equal(result.ok, true);
      assert.equal(result.recovered, true);
      assert.equal(telegramSends, 1);
      assert.equal(state.incident, false);
    } finally { global.fetch = originalFetch; }
  });
});

test("failed Telegram delivery releases the incident claim so the next run can retry", async () => {
  await withEnv(env, async () => {
    const state = { incident: false, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
      if (String(url).startsWith("https://monitor-test.example/")) return okResponse(503);
      return okResponse(502, { ok: false });
    };
    try {
      await assert.rejects(run(), /MONITOR_TELEGRAM_DELIVERY_FAILED/);
      assert.equal(state.incident, false);
    } finally { global.fetch = originalFetch; }
  });
});


test("database failure triggers a single availability alert", async () => {
  await withEnv(env, async () => {
    const state = { incident: false, databaseRow: healthyRow(), databaseError: true };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    let telegramSends = 0;
    global.fetch = async (url) => {
      if (String(url).startsWith("https://monitor-test.example/")) return okResponse(200);
      telegramSends += 1;
      return okResponse(200, { ok: true });
    };
    try {
      const result = await run();
      assert.equal(result.ok, false);
      assert.equal(result.database.ok, false);
      assert.equal(result.alertSent, true);
      assert.equal(telegramSends, 1);
    } finally { global.fetch = originalFetch; }
  });
});

test("website timeout is treated as an outage and triggers an alert", async () => {
  await withEnv(env, async () => {
    const state = { incident: false, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    let telegramSends = 0;
    global.fetch = async (url) => {
      if (String(url).startsWith("https://monitor-test.example/")) {
        const error = new Error("simulated timeout");
        error.name = "AbortError";
        throw error;
      }
      telegramSends += 1;
      return okResponse(200, { ok: true });
    };
    try {
      const result = await run();
      assert.equal(result.ok, false);
      assert.equal(result.website.ok, false);
      assert.equal(result.website.status, null);
      assert.equal(result.alertSent, true);
      assert.equal(telegramSends, 1);
    } finally { global.fetch = originalFetch; }
  });
});

test("invalid Telegram configuration does not leave a stuck incident claim", async () => {
  await withEnv({ ...env, TELEGRAM_BOT_TOKEN: "invalid-token" }, async () => {
    const state = { incident: false, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    global.fetch = async (url) => {
      if (String(url).startsWith("https://monitor-test.example/")) return okResponse(503);
      throw new Error("Telegram should not be called with invalid config");
    };
    try {
      await assert.rejects(run(), /MONITOR_TELEGRAM_CONFIG_INVALID/);
      assert.equal(state.incident, false);
    } finally { global.fetch = originalFetch; }
  });
});


test("Telegram diagnostic sends labeled alert and recovery test messages without changing incident state", async () => {
  await withEnv(env, async () => {
    const state = { incident: true, databaseRow: healthyRow() };
    const run = loadMonitor(state);
    const originalFetch = global.fetch;
    const messages = [];
    global.fetch = async (url, options) => {
      assert.match(String(url), /^https:\/\/api\.telegram\.org\/bot/);
      messages.push(JSON.parse(options.body).text);
      return okResponse(200, { ok: true });
    };
    try {
      const result = await run.sendMonitorTestNotifications();
      assert.equal(result.ok, true);
      assert.equal(result.messagesSent, 2);
      assert.match(messages[0], /TEST ALERT/);
      assert.match(messages[1], /TEST RECOVERY/);
      assert.equal(messages.length, 2);
      assert.equal(state.incident, true);
    } finally { global.fetch = originalFetch; }
  });
});
