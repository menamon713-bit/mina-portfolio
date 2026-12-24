"use strict";

const crypto = require("crypto");
const { getClientKey } = require("./client-ip");
const { hit, claimOnce } = require("./rate-limit");

const ALERT_WINDOW_SECONDS = 900;
const ALERT_THRESHOLD = 3;

const DECOY_404_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <title>404 — Page unavailable</title>
</head>
<body>
  <main>
    <h1>404 — Page unavailable</h1>
    <p>The requested resource could not be found.</p>
    <p><a href="/">Return to the homepage</a></p>
  </main>
</body>
</html>`;

let telemetryErrorReported = false;

function classifyProbe(slug) {
  if (
    typeof slug !== "string" ||
    slug.length === 0 ||
    slug.length > 100 ||
    slug.includes("/")
  ) {
    return null;
  }

  if (slug.startsWith(".")) return "hidden-resource";
  if (/\.(?:php|asp|aspx|cgi|sql|bak|old)$/i.test(slug)) {
    return "legacy-or-backup-resource";
  }
  if (/(?:^|[-_.])(?:admin|administrator|login|dashboard|console)(?:$|[-_.])/i.test(slug)) {
    return "administrative-surface";
  }
  if (/(?:backup|config|database|private|secret|archive)/i.test(slug)) {
    return "sensitive-resource-name";
  }

  return null;
}

function sendDecoy404(res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.status(404).send(DECOY_404_HTML);
}

async function recordSuspiciousProbe(req, category) {
  const clientKey = getClientKey(req);
  if (!clientKey) return;

  const hmacKey = process.env.KV_REST_API_TOKEN;
  if (typeof hmacKey !== "string" || hmacKey.length < 16) return;

  const sourceDigest = crypto
    .createHmac("sha256", hmacKey)
    .update(clientKey, "utf8")
    .digest("hex");

  try {
    const count = await hit(
      `mash:deception:probe:${sourceDigest}`,
      ALERT_WINDOW_SECONDS
    );

    if (count < ALERT_THRESHOLD) return;

    const shouldLog = await claimOnce(
      `mash:deception:alert:${sourceDigest}`,
      ALERT_WINDOW_SECONDS
    );

    if (!shouldLog) return;

    console.warn("[CYVEX_DECEPTION]", JSON.stringify({
      event: "repeated_suspicious_route_probe",
      category,
      occurrences: count,
      window_seconds: ALERT_WINDOW_SECONDS,
      timestamp: new Date().toISOString()
    }));
  } catch {
    if (!telemetryErrorReported) {
      telemetryErrorReported = true;
      console.error("[CYVEX_DECEPTION] telemetry_unavailable");
    }
  }
}

module.exports = {
  classifyProbe,
  sendDecoy404,
  recordSuspiciousProbe,
  DECOY_404_HTML
};
