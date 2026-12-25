"use strict";

const {
  requireAdmin,
  getCookie,
  revokeSession,
  clearSessionCookie,
  checkSameOrigin
} = require("../_lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // Preserve the legacy logout URL through a Vercel rewrite.
  if (req.query?.mode === "logout") {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method not allowed." });
    }
    if (!checkSameOrigin(req)) {
      return res.status(403).json({ error: "Forbidden origin." });
    }

    const token = getCookie(req);
    if (token) {
      try {
        await revokeSession(token);
      } catch {
        console.error("[admin-logout] Session revocation failed.");
        return res.status(503).json({ error: "Logout service temporarily unavailable." });
      }
    }
    clearSessionCookie(res);
    return res.status(200).json({ success: true });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!(await requireAdmin(req, res))) return;
  return res.status(200).json({ authenticated: true });
};
