"use strict";

const fs = require("fs");
const path = require("path");
const { neon } = require("@neondatabase/serverless");
const { getClientKey } = require("./_lib/client-ip");
const { consume } = require("./_lib/rate-limit");
const {
  classifyProbe,
  sendDecoy404,
  recordSuspiciousProbe
} = require("./_lib/deception");

const RESERVED_SECTIONS = new Set([
  "home",
  "about",
  "skills",
  "projects",
  "contact"
]);

const RATE_LIMIT = 120;
const RATE_WINDOW = 60;

function sendError(res, status, message) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(status).send(message);
}

async function allowRequest(req, res) {
  const clientKey = getClientKey(req);

  if (!clientKey) {
    sendError(res, 400, "Invalid client address.");
    return false;
  }

  try {
    const result = await consume(
      `mash:public-api:${clientKey}`,
      RATE_WINDOW,
      RATE_LIMIT
    );

    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfter));
      sendError(res, 429, "Too many requests. Please try again later.");
      return false;
    }

    return true;
  } catch {
    console.error("[public-page] Rate limit service unavailable.");
    sendError(res, 503, "Service temporarily unavailable.");
    return false;
  }
}

function servePortfolioShell(res) {
  try {
    const html = fs.readFileSync(
      path.join(process.cwd(), "index.html"),
      "utf8"
    );

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(html);
  } catch (error) {
    console.error("[public-page] Portfolio shell unavailable.", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    return sendError(res, 503, "Page temporarily unavailable.");
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendError(res, 405, "Method not allowed.");
  }

  const slug = req.query?.slug;
  const probeCategory = classifyProbe(slug);
  const validSlug =
    typeof slug === "string" &&
    /^[a-zA-Z0-9_-]{1,100}$/.test(slug);

  if (!validSlug) {
    if (probeCategory) {
      if (!(await allowRequest(req, res))) return;
      await recordSuspiciousProbe(req, probeCategory);
    }
    return sendDecoy404(res);
  }

  const normalizedSlug = slug.toLowerCase();

  if (RESERVED_SECTIONS.has(normalizedSlug)) {
    return servePortfolioShell(res);
  }

  if (!(await allowRequest(req, res))) return;

  const databaseUrl = process.env.DATABASE_URL;

  if (typeof databaseUrl !== "string" || !databaseUrl.trim()) {
    return sendError(res, 503, "Page temporarily unavailable.");
  }

  try {
    const sql = neon(databaseUrl);
    const rows = await sql`
      SELECT 1
      FROM public.site_pages
      WHERE slug = ${normalizedSlug}
        AND is_published IS TRUE
      LIMIT 1
    `;

    if (!rows.length) {
      if (probeCategory) {
        await recordSuspiciousProbe(req, probeCategory);
      }
      return sendDecoy404(res);
    }

    return servePortfolioShell(res);
  } catch (error) {
    console.error("[public-page] Published page lookup failed.", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    return sendError(res, 503, "Page temporarily unavailable.");
  }
};
