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

  return Promise.resolve()
    .then(callback)
    .finally(() => {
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

function response(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() { return payload; }
  };
}

function createWebhookResponse() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}

const clientKey = "ip:203.0.113.9";
const telegramEnv = {
  TELEGRAM_BOT_TOKEN: "123456:abcdefghijklmnopqrstuvwxyzABCDE",
  TELEGRAM_CHAT_IDS: "8751045482",
  TELEGRAM_WEBHOOK_SECRET: "test_webhook_secret_12345678901234567890"
};

test("failed-login alert is delivered at the configured threshold without exposing secrets", async () => {
  await withEnv(telegramEnv, async () => {
    let count = 0;
    let claims = 0;
    let sent;
    const alerts = loadFresh("server/legacy-api/_lib/security-alerts.js", {
      "./rate-limit": {
        async consume() { return { count: ++count }; },
        async claimOnce() { claims += 1; return true; }
      }
    });
    const originalFetch = global.fetch;
    global.fetch = async (url, options) => {
      sent = { url: String(url), body: JSON.parse(options.body) };
      return response(200, { ok: true, result: { message_id: 1 } });
    };

    try {
      await alerts.recordAdminLoginFailure(clientKey, "invalid_password");
      await alerts.recordAdminLoginFailure(clientKey, "invalid_password");
      assert.equal(sent, undefined);
      await alerts.recordAdminLoginFailure(clientKey, "invalid_password");

      assert.equal(claims, 1);
      assert.equal(sent.body.chat_id, "8751045482");
      assert.match(sent.body.text, /Repeated failed admin login/);
      assert.match(sent.body.text, /Attempts in 15 minutes: 3/);
      assert.doesNotMatch(sent.body.text, /123456:abcdefghijklmnopqrstuvwxyzABCDE/);
      assert.doesNotMatch(sent.body.text, /203\.0\.113\.9/);
      assert.equal(sent.url.includes(telegramEnv.TELEGRAM_BOT_TOKEN), true);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("failed-login alert respects the distributed cooldown", async () => {
  await withEnv(telegramEnv, async () => {
    let sends = 0;
    const alerts = loadFresh("server/legacy-api/_lib/security-alerts.js", {
      "./rate-limit": {
        async consume() { return { count: 3 }; },
        async claimOnce() { return false; }
      }
    });
    const originalFetch = global.fetch;
    global.fetch = async () => {
      sends += 1;
      return response(200, { ok: true, result: {} });
    };

    try {
      await alerts.recordAdminLoginFailure(clientKey, "invalid_totp");
      assert.equal(sends, 0);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("successful admin login sends a notification without raw client IP", async () => {
  await withEnv(telegramEnv, async () => {
    let sent;
    const alerts = loadFresh("server/legacy-api/_lib/security-alerts.js", {
      "./rate-limit": {
        async consume() { return { count: 1 }; },
        async claimOnce() { return true; }
      }
    });
    const originalFetch = global.fetch;
    global.fetch = async (_url, options) => {
      sent = JSON.parse(options.body);
      return response(200, { ok: true, result: {} });
    };

    try {
      await alerts.recordAdminLoginSuccess(clientKey);
      assert.equal(sent.chat_id, "8751045482");
      assert.match(sent.text, /Successful admin login/);
      assert.doesNotMatch(sent.text, /203\.0\.113\.9/);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("Telegram delivery failures are contained and do not throw into login flow", async () => {
  await withEnv(telegramEnv, async () => {
    const alerts = loadFresh("server/legacy-api/_lib/security-alerts.js", {
      "./rate-limit": {
        async consume() { return { count: 3 }; },
        async claimOnce() { return true; }
      }
    });
    const originalFetch = global.fetch;
    const originalError = console.error;
    global.fetch = async () => response(502, { ok: false });
    console.error = () => {};

    try {
      await assert.doesNotReject(
        alerts.recordAdminLoginFailure(clientKey, "invalid_password")
      );
    } finally {
      global.fetch = originalFetch;
      console.error = originalError;
    }
  });
});

test("failed-login alert releases its cooldown when Telegram delivery fails", async () => {
  await withEnv(telegramEnv, async () => {
    let resets = 0;
    const alerts = loadFresh("server/legacy-api/_lib/security-alerts.js", {
      "./rate-limit": {
        async consume() { return { count: 3 }; },
        async claimOnce() { return true; },
        async reset(key) {
          assert.match(key, /^mash:security:login-alert-cooldown:/);
          resets += 1;
        }
      }
    });
    const originalFetch = global.fetch;
    const originalError = console.error;
    global.fetch = async () => response(502, { ok: false });
    console.error = () => {};

    try {
      await assert.doesNotReject(
        alerts.recordAdminLoginFailure(clientKey, "invalid_totp")
      );
      assert.equal(resets, 1);
    } finally {
      global.fetch = originalFetch;
      console.error = originalError;
    }
  });
});

test("Telegram webhook rejects a wrong secret before processing the update", async () => {
  await withEnv(telegramEnv, async () => {
    let claims = 0;
    const webhook = loadFresh("server/legacy-api/_lib/telegram-monitor.js", {
      "./rate-limit": {
        async claimOnce() { claims += 1; return true; },
        async reset() {}
      },
      "@neondatabase/serverless": {
        neon() { throw new Error("database must not be accessed"); }
      }
    });
    const req = {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "wrong_secret_value" },
      body: { update_id: 1, message: { text: "/help", chat: { id: 8751045482 }, from: { id: 8751045482 } } }
    };
    const res = createWebhookResponse();

    await webhook(req, res);
    assert.equal(res.statusCode, 403);
    assert.equal(claims, 0);
  });
});

test("Telegram webhook rejects same-character-length non-ASCII secrets without throwing", async () => {
  await withEnv(telegramEnv, async () => {
    const webhook = loadFresh("server/legacy-api/_lib/telegram-monitor.js", {
      "./rate-limit": {
        async claimOnce() { throw new Error("must not claim invalid secret"); },
        async reset() {}
      },
      "@neondatabase/serverless": {
        neon() { throw new Error("database must not be accessed"); }
      }
    });
    const supplied = "é".repeat(telegramEnv.TELEGRAM_WEBHOOK_SECRET.length);
    const req = {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": supplied },
      body: { update_id: 2, message: { text: "/help", chat: { id: 8751045482 }, from: { id: 8751045482 } } }
    };
    const res = createWebhookResponse();

    await assert.doesNotReject(webhook(req, res));
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.payload, { error: "Forbidden." });
  });
});

test("Telegram webhook ignores unauthorized senders and deduplicates authorized updates", async () => {
  await withEnv(telegramEnv, async () => {
    let claims = 0;
    let sends = 0;
    const webhook = loadFresh("server/legacy-api/_lib/telegram-monitor.js", {
      "./rate-limit": {
        async claimOnce() { claims += 1; return claims === 1; },
        async reset() {}
      },
      "@neondatabase/serverless": {
        neon() { throw new Error("database must not be accessed for help"); }
      }
    });
    const originalFetch = global.fetch;
    global.fetch = async () => {
      sends += 1;
      return response(200, { ok: true, result: { message_id: 1 } });
    };

    const makeRequest = (updateId, chatId, senderId) => ({
      method: "POST",
      headers: {
        "x-telegram-bot-api-secret-token": telegramEnv.TELEGRAM_WEBHOOK_SECRET
      },
      body: {
        update_id: updateId,
        message: { text: "/help", chat: { id: chatId }, from: { id: senderId } }
      }
    });

    try {
      const unauthorized = createWebhookResponse();
      await webhook(makeRequest(10, 999999999, 999999999), unauthorized);
      assert.equal(unauthorized.statusCode, 200);
      assert.equal(claims, 0);
      assert.equal(sends, 0);

      const first = createWebhookResponse();
      await webhook(makeRequest(11, 8751045482, 8751045482), first);
      assert.equal(first.statusCode, 200);
      assert.equal(claims, 1);
      assert.equal(sends, 1);

      const duplicate = createWebhookResponse();
      await webhook(makeRequest(11, 8751045482, 8751045482), duplicate);
      assert.equal(duplicate.statusCode, 200);
      assert.equal(claims, 2);
      assert.equal(sends, 1);
    } finally {
      global.fetch = originalFetch;
    }
  });
});


test("webhook releases the update claim and requests Telegram retry when reply delivery fails", async () => {
  await withEnv(telegramEnv, async () => {
    let claims = 0;
    let resets = 0;
    const webhook = loadFresh("server/legacy-api/_lib/telegram-monitor.js", {
      "./rate-limit": {
        async claimOnce() { claims += 1; return true; },
        async reset() { resets += 1; }
      },
      "@neondatabase/serverless": {
        neon() { throw new Error("database must not be accessed for help"); }
      }
    });
    const originalFetch = global.fetch;
    global.fetch = async () => response(502, { ok: false });
    const req = {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": telegramEnv.TELEGRAM_WEBHOOK_SECRET },
      body: {
        update_id: 12,
        message: { text: "/help", chat: { id: 8751045482 }, from: { id: 8751045482 } }
      }
    };
    const res = createWebhookResponse();

    try {
      await webhook(req, res);
      assert.equal(res.statusCode, 503);
      assert.equal(claims, 1);
      assert.equal(resets, 1);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("webhook rejects malformed Telegram configuration without exposing values", async () => {
  await withEnv({
    TELEGRAM_BOT_TOKEN: "not-a-valid-token",
    TELEGRAM_CHAT_IDS: "not-a-chat-id",
    TELEGRAM_WEBHOOK_SECRET: "short"
  }, async () => {
    const webhook = loadFresh("server/legacy-api/_lib/telegram-monitor.js", {
      "./rate-limit": {
        async claimOnce() { throw new Error("must not claim invalid config"); },
        async reset() {}
      },
      "@neondatabase/serverless": {
        neon() { throw new Error("database must not be accessed"); }
      }
    });
    const originalFetch = global.fetch;
    let sent = false;
    global.fetch = async () => {
      sent = true;
      return response(200, { ok: true, result: {} });
    };
    const req = {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "short" },
      body: {
        update_id: 13,
        message: { text: "/security", chat: { id: 8751045482 }, from: { id: 8751045482 } }
      }
    };
    const res = createWebhookResponse();

    try {
      await webhook(req, res);
      assert.equal(res.statusCode, 503);
      assert.equal(sent, false);
      assert.deepEqual(res.payload, { error: "Telegram monitor is not configured." });
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("site and status commands include database content counts", async () => {
  await withEnv({ ...telegramEnv, DATABASE_URL: "postgres://test" }, async () => {
    const webhook = loadFresh("server/legacy-api/_lib/telegram-monitor.js", {
      "./rate-limit": {
        async claimOnce() { return true; },
        async reset() {}
      },
      "@neondatabase/serverless": {
        neon() {
          return {
            async query() {
              return [{
                database_role: "mash_app_runtime",
                database_name: "neondb",
                check_result: 1,
                visible_projects: 6,
                published_pages: 3
              }];
            }
          };
        }
      }
    });
    const originalFetch = global.fetch;
    const sent = [];
    global.fetch = async (url) => {
      if (String(url).endsWith("/api/health")) return response(200, { success: true });
      return response(200, { ok: true, result: {} });
    };
    const makeRequest = (updateId, command) => ({
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": telegramEnv.TELEGRAM_WEBHOOK_SECRET },
      body: {
        update_id: updateId,
        message: { text: "/" + command, chat: { id: 8751045482 }, from: { id: 8751045482 } }
      }
    });

    global.fetch = async (url, options) => {
      if (String(url).endsWith("/api/health")) return response(200, { success: true });
      sent.push(JSON.parse(options.body).text);
      return response(200, { ok: true, result: {} });
    };

    try {
      const siteRes = createWebhookResponse();
      await webhook(makeRequest(14, "site"), siteRes);
      const statusRes = createWebhookResponse();
      await webhook(makeRequest(15, "status"), statusRes);
      assert.equal(siteRes.statusCode, 200);
      assert.equal(statusRes.statusCode, 200);
      assert.match(sent[0], /Visible projects: 6/);
      assert.match(sent[0], /Published pages: 3/);
      assert.match(sent[1], /PROJECT OVERVIEW/);
      assert.match(sent[1], /Overall: HEALTHY/);
    } finally {
      global.fetch = originalFetch;
    }
  });
});
