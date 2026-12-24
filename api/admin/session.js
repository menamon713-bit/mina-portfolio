"use strict";

const fs = require("fs");
const path = require("path");
const {
  requireAdmin,
  getDashboardCookie,
  isSessionActive,
  getCookie,
  revokeSession,
  clearSessionCookie,
  checkSameOrigin
} = require("../_lib/admin-auth");

function redirectToLogin(res) {
  clearSessionCookie(res);
  res.setHeader("Location", "/admin.html");
  return res.status(302).end();
}

async function serveDashboard(req, res) {
  const token = getDashboardCookie(req);
  let active;

  try {
    active = await isSessionActive(token);
  } catch {
    console.error("[admin-session] Dashboard session verification unavailable.");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(503).send("Admin service temporarily unavailable.");
  }

  if (!active) {
    return redirectToLogin(res);
  }

  try {
    const html = fs.readFileSync(
      path.join(process.cwd(), "api", "_lib", "private", "dashboard.html"),
      "utf8"
    );

    res.setHeader("Cache-Control", "no-store, max-age=0, must-revalidate");
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(html);
  } catch (error) {
    console.error("[admin-session] Dashboard file unavailable.", {
      name: error?.name || "UnknownError",
      code: error?.code || "NO_CODE"
    });
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.status(503).send("Admin dashboard temporarily unavailable.");
  }
}

async function handleLogout(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  if (!checkSameOrigin(req)) {
    return res.status(403).json({
      error: "Forbidden origin."
    });
  }

  const token = getCookie(req);

  if (token) {
    try {
      await revokeSession(token);
    } catch {
      console.error("[admin-session] Session revocation failed.");
      return res.status(503).json({
        error: "Logout service temporarily unavailable."
      });
    }
  }

  clearSessionCookie(res);
  return res.status(200).json({
    success: true
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0, must-revalidate");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.query?.view === "dashboard") {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: "Method not allowed." });
    }
    return serveDashboard(req, res);
  }

  if (req.query?.view === "logout") {
    return handleLogout(req, res);
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  if (!(await requireAdmin(req, res))) return;

  return res.status(200).json({
    authenticated: true
  });
};
