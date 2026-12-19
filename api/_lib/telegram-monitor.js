"use strict";

const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");
const { claimOnce } = require("./rate-limit");

const TIMEOUT_MS = 4500;
const COMMANDS = new Set(["start", "help", "status", "site", "database", "health", "security"]);

function getConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const base = process.env.SITE_BASE_URL || "https://mina-portfolio-pied.vercel.app";

  if (
    typeof token !== "string" ||
    !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(token) ||
    typeof rawIds !== "string" ||
    typeof secret !== "string" ||
    !/^[A-Za-z0-9_-]{32,256}$/.test(secret)
  ) return null;

  const chatIds = Array.from(new Set(rawIds.split(",").map((id) => id.trim())));
  if (chatIds.length < 1 || chatIds.length > 5 ||
      chatIds.some((id) => !/^-?\d{5,20}$/.test(id))) return null;

  let url;
  try { url = new URL(base); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  return { token, chatIds, secret, siteBaseUrl: url.origin };
}

async function telegramCall(config, method, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(
      "https://api.telegram.org/bot" + config.token + "/" + method,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      }
    );
    if (!response.ok) throw new Error("TELEGRAM_API_ERROR");
    const data = await response.json();
    if (!data || data.ok !== true) throw new Error("TELEGRAM_API_ERROR");
    return data.result;
  } finally {
    clearTimeout(timer);
  }
}

async function sendMessage(config, chatId, message) {
  return telegramCall(config, "sendMessage", {
    chat_id: chatId,
    text: message,
    disable_web_page_preview: true
  });
}

async function checkSite(config) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(config.siteBaseUrl + "/api/health", {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      redirect: "error"
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: null };
  } finally {
    clearTimeout(timer);
  }
}

async function checkDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    return { ok: false, reason: "DATABASE_URL is not configured." };
  }

  try {
    const sql = neon(connectionString);
    const rows = await sql.query(
      "SELECT current_user AS database_role, current_database() AS database_name, 1 AS check_result"
    );
    const row = rows[0];
    if (!row || Number(row.check_result) !== 1) {
      return { ok: false, reason: "Database health query failed." };
    }
    return { ok: true, role: row.database_role, database: row.database_name };
  } catch {
    return { ok: false, reason: "Database connection or query failed." };
  }
}

function helpText() {
  return [
    "M.A.S.H CYVEX — Project Monitor",
    "",
    "/status — project overview",
    "/site — website availability",
    "/database — database connection and runtime role",
    "/health — website and database checks",
    "/security — security monitoring configuration",
    "/help — command list",
    "",
    "Read-only mode: no deployments, file changes, or database writes."
  ].join("\n");
}

async function buildReply(command, config) {
  if (command === "start" || command === "help") return helpText();

  if (command === "site") {
    const site = await checkSite(config);
    return [
      "M.A.S.H CYVEX — WEBSITE",
      "Status: " + (site.ok ? "ONLINE" : "UNAVAILABLE"),
      "HTTP: " + (site.status === null ? "No response" : site.status),
      config.siteBaseUrl
    ].join("\n");
  }

  if (command === "database") {
    const db = await checkDatabase();
    if (!db.ok) return "DATABASE: CHECK FAILED\n" + db.reason;
    return [
      "M.A.S.H CYVEX — DATABASE",
      "Connection: OK",
      "Runtime role: " + db.role,
      "Database: " + db.database,
      db.role === "mash_app_runtime"
        ? "Runtime role check: PASS"
        : "Runtime role check: WARNING — expected mash_app_runtime"
    ].join("\n");
  }

  if (command === "health" || command === "status") {
    const results = await Promise.all([checkSite(config), checkDatabase()]);
    const site = results[0];
    const db = results[1];
    return [
      "M.A.S.H CYVEX — HEALTH REPORT",
      "Website: " + (site.ok ? "ONLINE" : "UNAVAILABLE") +
        " (HTTP " + (site.status === null ? "no response" : site.status) + ")",
      "Database: " + (db.ok ? "CONNECTED" : "UNAVAILABLE"),
      db.ok ? "Database role: " + db.role : db.reason,
      db.ok && db.role !== "mash_app_runtime"
        ? "WARNING: database role is not mash_app_runtime."
        : db.ok ? "Runtime role: PASS" : "",
      "",
      "Read-only checks do not prove the absence of vulnerabilities."
    ].filter(Boolean).join("\n");
  }

  if (command === "security") {
    const configured = Boolean(
      process.env.TELEGRAM_BOT_TOKEN &&
      process.env.TELEGRAM_CHAT_IDS &&
      process.env.TELEGRAM_WEBHOOK_SECRET
    );
    return [
      "M.A.S.H CYVEX — SECURITY MONITOR",
      "Telegram configuration: " + (configured ? "PRESENT" : "INCOMPLETE"),
      "Admin alerts: threshold-based failed-login alerts and successful-login notifications.",
      "No passwords, tokens, raw IP addresses, or session data are exposed.",
      "Configuration status is not a full security audit."
    ].join("\n");
  }

  return helpText();
}

module.exports = async function telegramWebhook(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const config = getConfig();
  if (!config) {
    return res.status(503).json({ error: "Telegram monitor is not configured." });
  }

  const supplied = req.headers["x-telegram-bot-api-secret-token"];
  if (typeof supplied !== "string" ||
      supplied.length !== config.secret.length ||
      !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(config.secret))) {
    return res.status(403).json({ error: "Forbidden." });
  }

  const update = req.body;
  if (!update || typeof update !== "object" ||
      !Number.isSafeInteger(update.update_id) || update.update_id < 0) {
    return res.status(400).json({ error: "Invalid update." });
  }

  const message = update.message;
  const chatId = message && message.chat && message.chat.id;
  const senderId = message && message.from && message.from.id;

  if (!Number.isSafeInteger(chatId) || !Number.isSafeInteger(senderId) ||
      String(chatId) !== String(senderId) ||
      !config.chatIds.includes(String(chatId))) {
    return res.status(200).json({ ok: true });
  }

  const text = typeof message.text === "string" ? message.text.trim() : "";
  const match = text.match(/^\/([a-zA-Z]+)(?:@[a-zA-Z0-9_]+)?(?:\s|$)/);
  if (!match) return res.status(200).json({ ok: true });

  const command = match[1].toLowerCase();
  try {
    const claimed = await claimOnce("mash:telegram:update:" + update.update_id, 86400);
    if (!claimed) return res.status(200).json({ ok: true });

    const reply = COMMANDS.has(command)
      ? await buildReply(command, config)
      : "Unknown command. Send /help to see available commands.";
    await sendMessage(config, chatId, reply);
    return res.status(200).json({ ok: true });
  } catch {
    console.error("[telegram-monitor] Command processing failed.");
    try {
      await sendMessage(config, chatId, "The check could not be completed. Try again shortly.");
    } catch {
      console.error("[telegram-monitor] Reply delivery failed.");
    }
    return res.status(200).json({ ok: true });
  }
};
