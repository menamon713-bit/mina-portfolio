"use strict";

const crypto = require("crypto");
const { consume, claimOnce } = require("./rate-limit");

const WINDOW_SECONDS = 15 * 60;
const ALERT_THRESHOLD = 3;
const ALERT_COOLDOWN_SECONDS = 15 * 60;
const TELEGRAM_TIMEOUT_MS = 4000;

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

async function sendTelegramAlert(config, message) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${config.token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: "",
          text: message,
          disable_web_page_preview: true
        }),
        signal: controller.signal
      }
    );

    if (!response.ok) {
      throw new Error("TELEGRAM_DELIVERY_FAILED");
    }

    const result = await response.json();

    if (!result || result.ok !== true) {
      throw new Error("TELEGRAM_DELIVERY_FAILED");
    }

    return true;
  } catch {
    throw new Error("TELEGRAM_DELIVERY_FAILED");
  } finally {
    clearTimeout(timer);
  }
}

async function recordAdminLoginFailure(clientKey, reason) {
  const allowedReasons = new Set([
    "invalid_password",
    "invalid_totp",
    "rate_limited"
  ]);

  if (
    typeof clientKey !== "string" ||
    !/^ip:[a-f0-9:.]+(?:::\/64)?$|^ip:\d{1,3}(?:\.\d{1,3}){3}$/.test(clientKey) ||
    !allowedReasons.has(reason)
  ) {
    return;
  }

  const fingerprint = crypto
    .createHash("sha256")
    .update(clientKey, "utf8")
    .digest("hex")
    .slice(0, 16);

  const event = {
    type: "admin_login_failure",
    reason,
    client_fingerprint: fingerprint,
    timestamp: new Date().toISOString()
  };

  console.warn("[security-event]", JSON.stringify(event));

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

    const claimed = await claimOnce(
      `mash:security:login-alert-cooldown:${fingerprint}`,
      ALERT_COOLDOWN_SECONDS
    );

    if (!claimed) return;

    const message = [
      "M.A.S.H CYVEX — SECURITY ALERT",
      "Event: Repeated failed admin login",
      `Reason: ${reason}`,
      `Attempts in 15 minutes: ${result.count}`,
      `Client fingerprint: ${fingerprint}`,
      `Time (UTC): ${event.timestamp}`,
      "This indicates suspicious activity, not proof of a successful compromise."
    ].join("\n");

    const deliveries = await Promise.allSettled(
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

          if (!response.ok) throw new Error("TELEGRAM_DELIVERY_FAILED");
          const data = await response.json();
          if (!data || data.ok !== true) throw new Error("TELEGRAM_DELIVERY_FAILED");
        } finally {
          clearTimeout(timer);
        }
      })
    );

    if (deliveries.some((delivery) => delivery.status === "rejected")) {
      console.error("[security-alert] One or more Telegram deliveries failed.");
    }
  } catch {
    console.error("[security-alert] Failed to record or deliver login alert.");
  }
}

module.exports = { recordAdminLoginFailure };
