"use strict";

const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");
const { claimOnce, reset } = require("./rate-limit");

const TIMEOUT_MS = 4500;
const UPDATE_TTL_SECONDS = 86400;
const COMMANDS = new Set(["start", "help", "status", "site", "database", "health", "security"]);
const TOKEN_PATTERN = /^\d{5,15}:[A-Za-z0-9_-]{20,}$/;
const SECRET_PATTERN = /^[A-Za-z0-9_-]{32,256}$/;
const CHAT_ID_PATTERN = /^-?\d{5,20}$/;

function getSecurityConfigStatus() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const ids = typeof rawIds === "string"
    ? Array.from(new Set(rawIds.split(",").map((id) => id.trim())))
    : [];

  return {
    token: typeof token === "string" && TOKEN_PATTERN.test(token),
    chatIds: ids.length >= 1 && ids.length <= 5 &&
      ids.every((id) => CHAT_ID_PATTERN.test(id)),
    webhookSecret: typeof secret === "string" && SECRET_PATTERN.test(secret)
  };
}

function getConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const base = process.env.SITE_BASE_URL || "https://mina-portfolio-pied.vercel.app";
  const security = getSecurityConfigStatus();

  if (!security.token || !security.chatIds || !security.webhookSecret) return null;

  let url;
  try { url = new URL(base); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  return {
    token,
    chatIds: Array.from(new Set(rawIds.split(",").map((id) => id.trim()))),
    secret,
    siteBaseUrl: url.origin
  };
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
      "SELECT current_user AS database_role, current_database() AS database_name, 1 AS check_result, " +
      "(SELECT COUNT(*)::int FROM public.site_projects WHERE is_visible = TRUE) AS visible_projects, " +
      "(SELECT COUNT(*)::int FROM public.site_pages WHERE is_published = TRUE) AS published_pages"
    );
    const row = rows[0];
    if (!row || Number(row.check_result) !== 1) {
      return { ok: false, reason: "Database health query failed." };
    }
    return {
      ok: true,
      role: row.database_role,
      database: row.database_name,
      visibleProjects: Number(row.visible_projects),
      publishedPages: Number(row.published_pages)
    };
  } catch {
    return { ok: false, reason: "Database connection or monitoring query failed." };
  }
}

function helpText() {
  return [
    "M.A.S.H CYVEX — Project Monitor",
    "",
    "/status — project overview",
    "/site — website and public content availability",
    "/database — database connection, runtime role, and content counts",
    "/health — technical website and database checks",
    "/security — validated security monitoring configuration",
    "/help — command list",
    "",
    "Read-only mode: no deployments, file changes, or database writes."
  ].join("\n");
}

function formatDatabaseLines(db) {
  if (!db.ok) return ["Database: UNAVAILABLE", db.reason];
  return [
    "Database: CONNECTED",
    "Database role: " + db.role,
    "Runtime role: " + (db.role === "mash_app_runtime" ? "PASS" : "WARNING — expected mash_app_runtime"),
    "Visible projects: " + db.visibleProjects,
    "Published pages: " + db.publishedPages
  ];
}

function formatSecurityLines() {
  const status = getSecurityConfigStatus();
  return [
    "Telegram token: " + (status.token ? "FORMAT OK" : "INVALID FORMAT / MISSING"),
    "Allowed chat IDs: " + (status.chatIds ? "FORMAT OK" : "INVALID FORMAT / MISSING"),
    "Webhook secret: " + (status.webhookSecret ? "FORMAT OK" : "INVALID FORMAT / MISSING"),
    "Admin alerts: failed-login threshold alerts and successful-login notifications.",
    "No passwords, tokens, raw IP addresses, or session data are exposed.",
    "Format checks do not verify Telegram-side token acceptance or message delivery. This is not a full security audit."
  ];
}

async function buildReply(command, config) {
  if (command === "start" || command === "help") return helpText();

  if (command === "security") {
    return [
      "M.A.S.H CYVEX — SECURITY MONITOR",
      ...formatSecurityLines()
    ].join("\n");
  }

  if (command === "site") {
    const [site, db] = await Promise.all([checkSite(config), checkDatabase()]);
    const overallOk = site.ok && db.ok;
    return [
      "M.A.S.H CYVEX — WEBSITE STATUS",
      "Overall: " + (overallOk ? "ONLINE" : "DEGRADED"),
      "Health endpoint: " + (site.ok ? "ONLINE" : "UNAVAILABLE"),
      "HTTP: " + (site.status === null ? "No response" : site.status),
      ...formatDatabaseLines(db),
      config.siteBaseUrl
    ].join("\n");
  }

  if (command === "database") {
    const db = await checkDatabase();
    return [
      "M.A.S.H CYVEX — DATABASE",
      ...formatDatabaseLines(db)
    ].join("\n");
  }

  if (command === "health") {
    const [site, db] = await Promise.all([checkSite(config), checkDatabase()]);
    return [
      "M.A.S.H CYVEX — HEALTH REPORT",
      "Website API: " + (site.ok ? "ONLINE" : "UNAVAILABLE") +
        " (HTTP " + (site.status === null ? "no response" : site.status) + ")",
      ...formatDatabaseLines(db),
      "",
      "Read-only checks do not prove the absence of vulnerabilities."
    ].join("\n");
  }

  if (command === "status") {
    const [site, db] = await Promise.all([checkSite(config), checkDatabase()]);
    const security = getSecurityConfigStatus();
    const securityOk = security.token && security.chatIds && security.webhookSecret;
    const overallOk = site.ok && db.ok && db.role === "mash_app_runtime" && securityOk;
    return [
      "M.A.S.H CYVEX — PROJECT OVERVIEW",
      "Overall: " + (overallOk ? "HEALTHY" : "NEEDS ATTENTION"),
      "Website API: " + (site.ok ? "ONLINE" : "UNAVAILABLE"),
      "Database: " + (db.ok ? "CONNECTED" : "UNAVAILABLE"),
      db.ok ? "Runtime role: " + (db.role === "mash_app_runtime" ? "PASS" : "WARNING") : db.reason,
      db.ok ? "Visible projects: " + db.visibleProjects : "",
      db.ok ? "Published pages: " + db.publishedPages : "",
      "Telegram monitoring configuration: " + (securityOk ? "FORMAT OK" : "INVALID FORMAT"),
      "",
      "Use /health, /database, or /security for details."
    ].filter(Boolean).join("\n");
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
  const suppliedBuffer = typeof supplied === "string"
    ? Buffer.from(supplied, "utf8")
    : Buffer.alloc(0);
  const expectedBuffer = Buffer.from(config.secret, "utf8");
  if (suppliedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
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
  if (!COMMANDS.has(command)) {
    try {
      await sendMessage(config, chatId, "Unknown command. Send /help to see available commands.");
      return res.status(200).json({ ok: true });
    } catch {
      console.error("[telegram-monitor] Unknown-command reply delivery failed.");
      return res.status(503).json({ error: "Temporary delivery failure." });
    }
  }

  const updateKey = "mash:telegram:update:" + update.update_id;
  let claimed = false;

  try {
    claimed = await claimOnce(updateKey, UPDATE_TTL_SECONDS);
    if (!claimed) return res.status(200).json({ ok: true });
  } catch {
    console.error("[telegram-monitor] Update deduplication service failed.");
    return res.status(503).json({ error: "Temporary processing failure." });
  }

  let reply;
  try {
    reply = await buildReply(command, config);
  } catch {
    reply = "The check could not be completed. Try again shortly.";
  }

  try {
    await sendMessage(config, chatId, reply);
    return res.status(200).json({ ok: true });
  } catch {
    try {
      await reset(updateKey);
    } catch {
      console.error("[telegram-monitor] Failed to release update claim after delivery failure.");
    }
    console.error("[telegram-monitor] Reply delivery failed; Telegram retry requested.");
    return res.status(503).json({ error: "Temporary delivery failure." });
  }
};
