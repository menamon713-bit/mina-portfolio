"use strict";

const { neon } = require("@neondatabase/serverless");
const { peek, claimOnce, reset } = require("./rate-limit");

const CHECK_TIMEOUT_MS = 5000;
const TELEGRAM_TIMEOUT_MS = 4000;
const INCIDENT_TTL_SECONDS = 86400;
const INCIDENT_KEY = "mash:monitor:uptime:incident";

function getSiteBaseUrl() {
  const value = process.env.SITE_BASE_URL || "https://mina-portfolio-pied.vercel.app";
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error("MONITOR_SITE_URL_INVALID"); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error("MONITOR_SITE_URL_INVALID");
  }
  return parsed.origin;
}

async function checkWebsite() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(getSiteBaseUrl() + "/", {
      method: "GET",
      headers: { Accept: "text/html" },
      redirect: "error",
      signal: controller.signal
    });
    return { ok: response.status >= 200 && response.status < 400, status: response.status };
  } catch {
    return { ok: false, status: null };
  } finally {
    clearTimeout(timer);
  }
}

async function checkDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    return { ok: false, role: null, visibleProjects: null, publishedPages: null };
  }
  try {
    const sql = neon(connectionString);
    const rows = await sql.query(
      "SELECT current_user AS database_role, 1 AS check_result, " +
      "(SELECT COUNT(*)::int FROM public.site_projects WHERE is_visible = TRUE) AS visible_projects, " +
      "(SELECT COUNT(*)::int FROM public.site_pages WHERE is_published = TRUE) AS published_pages"
    );
    const row = rows[0];
    if (!row || Number(row.check_result) !== 1) {
      return { ok: false, role: null, visibleProjects: null, publishedPages: null };
    }
    return {
      ok: row.database_role === "mash_app_runtime",
      role: row.database_role,
      visibleProjects: Number(row.visible_projects),
      publishedPages: Number(row.published_pages)
    };
  } catch {
    return { ok: false, role: null, visibleProjects: null, publishedPages: null };
  }
}

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;
  if (typeof token !== "string" || !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(token) ||
      typeof rawIds !== "string") {
    throw new Error("MONITOR_TELEGRAM_CONFIG_INVALID");
  }
  const chatIds = [...new Set(rawIds.split(",").map((id) => id.trim()))];
  if (chatIds.length < 1 || chatIds.length > 5 || chatIds.some((id) => !/^-?\d{5,20}$/.test(id))) {
    throw new Error("MONITOR_TELEGRAM_CONFIG_INVALID");
  }
  return { token, chatIds };
}

async function sendTelegram(message) {
  const config = getTelegramConfig();
  const results = await Promise.allSettled(config.chatIds.map(async (chatId) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);
    try {
      const response = await fetch("https://api.telegram.org/bot" + config.token + "/sendMessage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("MONITOR_TELEGRAM_DELIVERY_FAILED");
      const data = await response.json();
      if (!data || data.ok !== true) throw new Error("MONITOR_TELEGRAM_DELIVERY_FAILED");
    } finally {
      clearTimeout(timer);
    }
  }));
  if (results.some((result) => result.status === "rejected")) {
    throw new Error("MONITOR_TELEGRAM_DELIVERY_FAILED");
  }
}

function formatFailure(site, db) {
  const reasons = [];
  if (!site.ok) reasons.push(site.status === null ? "Website unreachable" : "Website HTTP " + site.status);
  if (!db.ok) reasons.push(db.role && db.role !== "mash_app_runtime"
    ? "Unexpected database runtime role"
    : "Database check failed");
  return reasons.join("; ");
}

async function sendMonitorTestNotifications() {
  const timestamp = new Date().toISOString();

  // This diagnostic sends clearly labeled test messages only. It does not
  // inspect or mutate the production incident-deduplication key.
  await sendTelegram([
    "M.A.S.H CYVEX — MONITOR TEST",
    "Type: TEST ALERT (not a real incident)",
    "Purpose: Verify Telegram alert delivery.",
    "No website or database outage was simulated.",
    "Incident state was not changed.",
    "Time (UTC): " + timestamp
  ].join("\n"));

  await sendTelegram([
    "M.A.S.H CYVEX — MONITOR TEST",
    "Type: TEST RECOVERY (not a real recovery)",
    "Purpose: Verify Telegram recovery-message delivery.",
    "No website or database recovery was simulated.",
    "Incident state was not changed.",
    "Time (UTC): " + timestamp
  ].join("\n"));

  return { ok: true, messagesSent: 2, timestamp };
}

async function runUptimeMonitor() {
  const [site, db] = await Promise.all([checkWebsite(), checkDatabase()]);
  const healthy = site.ok && db.ok;
  const existingIncident = await peek(INCIDENT_KEY);
  const timestamp = new Date().toISOString();

  if (!healthy) {
    let claimed = false;
    if (!existingIncident) claimed = await claimOnce(INCIDENT_KEY, INCIDENT_TTL_SECONDS);
    if (claimed) {
      try {
        await sendTelegram([
          "M.A.S.H CYVEX — SERVICE ALERT",
          "Severity: CRITICAL",
          "Status: Website or database health check failed.",
          "Details: " + formatFailure(site, db),
          "Website HTTP: " + (site.status === null ? "No response" : site.status),
          "Database role: " + (db.role || "Unavailable"),
          "Time (UTC): " + timestamp,
          "This is an availability alert, not proof of a security breach."
        ].join("\n"));
      } catch (error) {
        try { await reset(INCIDENT_KEY); } catch {}
        throw error;
      }
    }
    return {
      ok: false,
      alertSent: claimed,
      website: site,
      database: { ok: db.ok, role: db.role },
      timestamp
    };
  }

  if (existingIncident) {
    await sendTelegram([
      "M.A.S.H CYVEX — SERVICE RECOVERED",
      "Status: Website and database checks are healthy again.",
      "Website HTTP: " + site.status,
      "Database role: " + db.role,
      "Visible projects: " + db.visibleProjects,
      "Published pages: " + db.publishedPages,
      "Time (UTC): " + timestamp
    ].join("\n"));
    await reset(INCIDENT_KEY);
    return {
      ok: true,
      recovered: true,
      website: site,
      database: { ok: db.ok, role: db.role, visibleProjects: db.visibleProjects, publishedPages: db.publishedPages },
      timestamp
    };
  }

  return {
    ok: true,
    recovered: false,
    website: site,
    database: { ok: db.ok, role: db.role, visibleProjects: db.visibleProjects, publishedPages: db.publishedPages },
    timestamp
  };
}

module.exports = { runUptimeMonitor, sendMonitorTestNotifications };
