"use strict";

const crypto = require("crypto");
const { consume, claimOnce, reset } = require("./rate-limit");

const WINDOW_SECONDS = 15 * 60;
const ALERT_THRESHOLD = 3;
const ALERT_COOLDOWN_SECONDS = 15 * 60;
const TELEGRAM_TIMEOUT_MS = 2500;

function getFingerprint(clientKey) {
  if (
    typeof clientKey !== "string" ||
    !/^ip:[a-f0-9:.]+(?:\/64)?$/i.test(clientKey)
  ) {
    return null;
  }

  return crypto
    .createHash("sha256")
    .update(clientKey, "utf8")
    .digest("hex")
    .slice(0, 16);
}

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;

  if (
    typeof token !== "string" ||
    !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(token) ||
    typeof rawIds !== "string"
  ) {
    return null;
  }

  const chatIds = [...new Set(rawIds.split(",").map((id) => id.trim()))];

  if (
    chatIds.length < 1 ||
    chatIds.length > 5 ||
    chatIds.some((id) => !/^-?\d{5,20}$/.test(id))
  ) {
    return null;
  }

  return { token, chatIds };
}

async function deliverTelegram(config, message) {
  const results = await Promise.allSettled(
    config.chatIds.map(async (chatId) => {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        TELEGRAM_TIMEOUT_MS
      );

      try {
        const response = await fetch(
          `https://api.telegram.org/bot${config.token}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: chatId,
              text: message,
              disable_web_page_preview: true
            }),
            signal: controller.signal
          }
        );

        if (!response.ok) {
          throw new Error("TELEGRAM_DELIVERY_FAILED");
        }

        const data = await response.json();

        if (!data || data.ok !== true) {
          throw new Error("TELEGRAM_DELIVERY_FAILED");
        }
      } finally {
        clearTimeout(timer);
      }
    })
  );

  if (results.some((result) => result.status === "rejected")) {
    console.error("[security-alert] One or more Telegram deliveries failed.");
    throw new Error("TELEGRAM_DELIVERY_FAILED");
  }
}

async function recordAdminLoginFailure(clientKey, reason) {
  const allowedReasons = new Set([
    "invalid_password",
    "invalid_totp",
    "rate_limited"
  ]);

  const fingerprint = getFingerprint(clientKey);

  if (!fingerprint || !allowedReasons.has(reason)) return;

  const timestamp = new Date().toISOString();

  console.warn("[security-event]", JSON.stringify({
    type: "admin_login_failure",
    reason,
    client_fingerprint: fingerprint,
    timestamp
  }));

  try {
    const result = await consume(
      `mash:security:login-failure:${fingerprint}`,
      WINDOW_SECONDS,
      100
    );

    if (result.count < ALERT_THRESHOLD) return;

    const config = getTelegramConfig();

    if (!config) {
      console.warn("[security-alert] Telegram is not configured.");
      return;
    }

    const cooldownKey = `mash:security:login-alert-cooldown:${fingerprint}`;
    const claimed = await claimOnce(
      cooldownKey,
      ALERT_COOLDOWN_SECONDS
    );

    if (!claimed) return;

    const message = [
      "M.A.S.H CYVEX — SECURITY ALERT",
      "Event: Repeated failed admin login",
      `Reason: ${reason}`,
      `Attempts in 15 minutes: ${result.count}`,
      `Client fingerprint: ${fingerprint}`,
      `Time (UTC): ${timestamp}`,
      "Suspicious activity detected; this is not proof of a successful compromise."
    ].join("\n");

    try {
      await deliverTelegram(config, message);
    } catch (error) {
      try {
        await reset(cooldownKey);
      } catch {
        console.error("[security-alert] Failed to release cooldown after delivery failure.");
      }
      throw error;
    }
  } catch {
    console.error("[security-alert] Failed to record or deliver login alert.");
  }
}

async function recordAdminLoginSuccess(clientKey) {
  const fingerprint = getFingerprint(clientKey);

  if (!fingerprint) return;

  const timestamp = new Date().toISOString();

  console.info("[security-event]", JSON.stringify({
    type: "admin_login_success",
    client_fingerprint: fingerprint,
    timestamp
  }));

  try {
    const config = getTelegramConfig();

    if (!config) return;

    await deliverTelegram(config, [
      "M.A.S.H CYVEX — ADMIN LOGIN",
      "Event: Successful admin login",
      `Client fingerprint: ${fingerprint}`,
      `Time (UTC): ${timestamp}`,
      "If you did not perform this login, revoke the admin session and rotate the admin credentials."
    ].join("\n"));
  } catch {
    console.error("[security-alert] Failed to deliver admin login notification.");
  }
}

module.exports = {
  recordAdminLoginFailure,
  recordAdminLoginSuccess
};
