"use strict";

const { neon } = require("@neondatabase/serverless");
const { claimOnce } = require("../_lib/rate-limit");

const TELEGRAM_TIMEOUT_MS = 4500;
const MAX_UPDATE_ID = 2 ** 53 - 1;
const COMMANDS = new Set(["start", "help", "status", "site", "database", "health", "security"]);

function getConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const siteBaseUrl = process.env.SITE_BASE_URL || "https://mina-portfolio-pied.vercel.app";

  if (
    typeof token !== "string" ||
    !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(token) ||
    typeof rawIds !== "string" ||
    typeof webhookSecret !== "string" ||
    !/^[A-Za-z0-9_-]{32,256}$/.test(webhookSecret)
  ) {
    return null;
  }

  const chatIds = [...new Set(rawIds.split(",").map((value) => value.trim()))];

  if (
    chatIds.length < 1 ||
    chatIds.length > 5 ||
    chatIds.some((id) => !/^-?\d{5,20}$/.test(id))
  ) {
    return null;
  }

  let siteUrl;
  try {
    siteUrl = new URL(siteBaseUrl);
  } catch {
    return null;
  }

  if (siteUrl.protocol !== "https:" || siteUrl.username || siteUrl.password) {
    return null;
  }

  return { token, chatIds, webhookSecret, siteBaseUrl: siteUrl.origin };
}

async function telegramRequest(token, method, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);

  try {
    const response = await fetch(
      \`https://api.telegram.org/bot\${token}/\${method}\`,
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

async function sendMessage(config, chatId, text) {
  return telegramRequest(config.token, "sendMessage", {
    chat_id: chatId,
    text,
    disable_web_page_preview: true
  });
}

async function checkSite(config) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);

  try {
    const response = await fetch(\`\${config.siteBaseUrl}/api/health\`, {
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
    const rows = await sql\`
      SELECT current_user AS database_role,
             current_database() AS database_name,
             1 AS check_result
    \`;

    const row = rows[0];
    if (!row || row.check_result !== 1) {
      return { ok: false, reason: "Database health query failed." };
    }

    return {
      ok: true,
      role: row.database_role,
      database: row.database_name
    };
  } catch {
    return { ok: false, reason: "Database connection or query failed." };
  }
}

function buildHelp() {
  return [
    "M.A.S.H CYVEX — Project Monitor",
    "",
    "/status — project overview",
    "/site — public website availability",
    "/database — database connection and runtime role",
    "/health — site and database checks",
    "/security — security monitoring configuration",
    "/help — command list",
    "",
    "This bot is read-only. It cannot change deployments, files, or database records."
  ].join("\n");
}

async function buildReply(command, config) {
  if (command === "start" || command === "help") return buildHelp();

  if (command === "site") {
    const site = await checkSite(config);
    return [
      "M.A.S.H CYVEX — WEBSITE",
      \`Status: \${site.ok ? "ONLINE" : "UNAVAILABLE"}\`,
      \`HTTP: \${site.status === null ? "No response" : site.status}\`,
      config.siteBaseUrl
    ].join("\n");
  }

  if (command === "database") {
    const db = await checkDatabase();
    if (!db.ok) return \`DATABASE: CHECK FAILED\n\${db.reason}\`;
    return [
      "M.A.S.H CYVEX — DATABASE",
      "Connection: OK",
      \`Runtime role: \${db.role}\`,
      \`Database: \${db.database}\`,
      db.role === "mash_app_runtime"
        ? "Runtime role check: PASS"
        : "Runtime role check: WARNING — expected mash_app_runtime"
    ].join("\n");
  }

  if (command === "health" || command === "status") {
    const [site, db] = await Promise.all([
      checkSite(config),
      checkDatabase()
    ]);
    return [
      "M.A.S.H CYVEX — HEALTH REPORT",
      \`Website: \${site.ok ? "ONLINE" : "UNAVAILABLE"} (HTTP \${site.status ?? "no response"})\`,
      \`Database: \${db.ok ? "CONNECTED" : "UNAVAILABLE"}\`,
      db.ok ? \`Database role: \${db.role}\` : db.reason,
      db.ok && db.role !== "mash_app_runtime"
        ? "WARNING: database role is not mash_app_runtime."
        : db.ok ? "Runtime role: PASS" : "",
      "",
      "Checks are read-only and do not prove the absence of vulnerabilities."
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
      \`Telegram configuration: \${configured ? "PRESENT" : "INCOMPLETE"}\`,
      "Admin login alerts: failed attempts (threshold-based) and successful logins.",
      "This command does not expose passwords, tokens, raw IP addresses, or session data.",
      "A green configuration status is not a full security audit."
    ].join("\n");
  }

  return buildHelp();
}

module.exports = async function handler(req, res) {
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

  const suppliedSecret = req.headers["x-telegram-bot-api-secret-token"];
  if (
    typeof suppliedSecret !== "string" ||
    suppliedSecret.length !== config.webhookSecret.length ||
    !require("crypto").timingSafeEqual(
      Buffer.from(suppliedSecret),
      Buffer.from(config.webhookSecret)
    )
  ) {
    return res.status(403).json({ error: "Forbidden." });
  }

  const update = req.body;
  if (
    !update ||
    typeof update !== "object" ||
    !Number.isSafeInteger(update.update_id) ||
    update.update_id < 0 ||
    update.update_id > MAX_UPDATE_ID
  ) {
    return res.status(400).json({ error: "Invalid update." });
  }

  const message = update.message;
  const chatId = message?.chat?.id;
  const senderId = message?.from?.id;

  if (
    !Number.isSafeInteger(chatId) ||
    !Number.isSafeInteger(senderId) ||
    String(chatId) !== String(senderId) ||
    !config.chatIds.includes(String(chatId))
  ) {
    return res.status(200).json({ ok: true });
  }

  const text = typeof message.text === "string" ? message.text.trim() : "";
  const match = text.match(/^\/([a-zA-Z]+)(?:@[a-zA-Z0-9_]+)?(?:\s|$)/);
  if (!match) return res.status(200).json({ ok: true });

  const command = match[1].toLowerCase();
  if (!COMMANDS.has(command)) {
    await sendMessage(config, chatId, "Unknown command. Send /help to see available commands.");
    return res.status(200).json({ ok: true });
  }

  try {
    const claimed = await claimOnce(
      \`mash:telegram:update:\${update.update_id}\`,
      86400
    );
    if (!claimed) return res.status(200).json({ ok: true });

    const reply = await buildReply(command, config);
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
