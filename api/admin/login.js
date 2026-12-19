"use strict";

const crypto = require("crypto");
const { promisify } = require("util");

const {
  createSession,
  setSessionCookie,
  checkSameOrigin
} = require("../_lib/admin-auth");

const { getClientKey } = require("../_lib/client-ip");
const { consume, reset } = require("../_lib/rate-limit");
const { verifyAndConsumeTotp } = require("../_lib/totp");
const {
  recordAdminLoginFailure,
  recordAdminLoginSuccess
} = require("../_lib/security-alerts");

const scrypt = promisify(crypto.scrypt);

const MAX_ATTEMPTS_PER_IP = 5;
const IP_WINDOW_SECONDS = 900;
const MAX_PASSWORD_LENGTH = 512;
const MAX_PASSWORD_BYTES = 2048;
const MAX_BODY_BYTES = 4096;

function send(res, status, data) {
  return res.status(status).json(data);
}

function isJsonRequest(req) {
  const contentType = req.headers?.["content-type"];

  return (
    typeof contentType === "string" &&
    /^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
      contentType.trim()
    )
  );
}

function isPlainObject(value) {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

// This checks the parsed body size, not the raw incoming stream size.
function isBodySizeValid(req, body) {
  const contentLength = req.headers?.["content-length"];

  if (contentLength !== undefined) {
    if (
      typeof contentLength !== "string" ||
      !/^\d+$/.test(contentLength) ||
      !Number.isSafeInteger(Number(contentLength))
    ) {
      return false;
    }

    if (Number(contentLength) > MAX_BODY_BYTES) {
      return false;
    }
  }

  try {
    const serialized = JSON.stringify(body);

    return (
      typeof serialized === "string" &&
      Buffer.byteLength(serialized, "utf8") <= MAX_BODY_BYTES
    );
  } catch {
    return false;
  }
}

function parseScryptHash(value) {
  if (typeof value !== "string") {
    return null;
  }

  const parts = value.split("$");

  if (
    parts.length !== 6 ||
    parts[0] !== "scrypt"
  ) {
    return null;
  }

  // Accept decimal integers only.
  if (
    !/^[1-9]\d*$/.test(parts[1]) ||
    !/^[1-9]\d*$/.test(parts[2]) ||
    !/^[1-9]\d*$/.test(parts[3])
  ) {
    return null;
  }

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);

  if (
    !Number.isSafeInteger(N) ||
    N < 2 ** 14 ||
    N > 2 ** 16 ||
    (N & (N - 1)) !== 0 ||
    !Number.isSafeInteger(r) ||
    r < 8 ||
    r > 16 ||
    !Number.isSafeInteger(p) ||
    p < 1 ||
    p > 4
  ) {
    return null;
  }

  if (
    !/^[A-Za-z0-9_-]+$/.test(parts[4]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[5])
  ) {
    return null;
  }

  const salt = Buffer.from(parts[4], "base64url");
  const hash = Buffer.from(parts[5], "base64url");

  if (
    salt.toString("base64url") !== parts[4] ||
    hash.toString("base64url") !== parts[5] ||
    salt.length < 16 ||
    salt.length > 64 ||
    hash.length < 32 ||
    hash.length > 128
  ) {
    return null;
  }

  return { N, r, p, salt, hash };
}

function getPasswordConfig() {
  const value = process.env.ADMIN_PASSWORD_HASH;

  if (
    typeof value !== "string" ||
    value.trim() === ""
  ) {
    throw new Error("ADMIN_PASSWORD_HASH is missing.");
  }

  const parsed = parseScryptHash(value.trim());

  if (!parsed) {
    throw new Error("ADMIN_PASSWORD_HASH is invalid.");
  }

  return parsed;
}

async function verifyPassword(input, config) {
  const derived = await scrypt(
    input,
    config.salt,
    config.hash.length,
    {
      N: config.N,
      r: config.r,
      p: config.p,
      maxmem:
        128 * config.N * config.r * 2 +
        1024 * 1024
    }
  );

  return (
    derived.length === config.hash.length &&
    crypto.timingSafeEqual(derived, config.hash)
  );
}

function isValidRateLimitResult(result) {
  return (
    result !== null &&
    typeof result === "object" &&
    typeof result.allowed === "boolean" &&
    Number.isSafeInteger(result.count) &&
    result.count >= 0 &&
    Number.isSafeInteger(result.retryAfter) &&
    result.retryAfter >= 1
  );
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return send(res, 405, {
      error: "Method not allowed."
    });
  }

  if (!checkSameOrigin(req)) {
    return send(res, 403, {
      error: "Forbidden origin."
    });
  }

  if (!isJsonRequest(req)) {
    return send(res, 415, {
      error: "Content-Type must be application/json."
    });
  }

  const body = req.body;

  if (!isPlainObject(body)) {
    return send(res, 400, {
      error: "Invalid request."
    });
  }

  if (!isBodySizeValid(req, body)) {
    return send(res, 413, {
      error: "Request body is too large or invalid."
    });
  }

  const keys = Object.keys(body);

  if (
    keys.length !== 2 ||
    !Object.prototype.hasOwnProperty.call(body, "password") ||
    !Object.prototype.hasOwnProperty.call(body, "totpCode") ||
    typeof body.password !== "string" ||
    body.password.length === 0 ||
    body.password.length > MAX_PASSWORD_LENGTH ||
    Buffer.byteLength(body.password, "utf8") > MAX_PASSWORD_BYTES ||
    typeof body.totpCode !== "string" ||
    !/^\d{6}$/.test(body.totpCode)
  ) {
    return send(res, 400, {
      error: "Invalid request."
    });
  }

  let passwordConfig;

  try {
    passwordConfig = getPasswordConfig();
  } catch {
    console.error(
      "[admin-login] Authentication configuration error."
    );

    return send(res, 503, {
      error: "Admin authentication is not configured."
    });
  }

  const clientKey = getClientKey(req);

  if (!clientKey) {
    return send(res, 503, {
      error: "Unable to verify client address."
    });
  }

  const ipKey = `mash:admin-login:${clientKey}`;

  try {
    const result = await consume(
      ipKey,
      IP_WINDOW_SECONDS,
      MAX_ATTEMPTS_PER_IP
    );

    if (!isValidRateLimitResult(result)) {
      throw new Error("INVALID_RATE_LIMIT_RESULT");
    }

    if (!result.allowed) {
      await recordAdminLoginFailure(clientKey, "rate_limited");
      res.setHeader(
        "Retry-After",
        String(result.retryAfter)
      );

      return send(res, 429, {
        error: "Too many login attempts. Try again later."
      });
    }
  } catch {
    console.error(
      "[admin-login] Rate limit service unavailable."
    );

    return send(res, 503, {
      error: "Login service temporarily unavailable."
    });
  }

  let validPassword;

  try {
    validPassword = await verifyPassword(
      body.password,
      passwordConfig
    );
  } catch {
    console.error(
      "[admin-login] Password verification failed."
    );

    return send(res, 503, {
      error: "Login service temporarily unavailable."
    });
  }

  if (!validPassword) {
    await recordAdminLoginFailure(clientKey, "invalid_password");
    return send(res, 401, {
      error: "Invalid password or authentication code."
    });
  }

  let validTotp;

  try {
    validTotp = await verifyAndConsumeTotp(
      body.totpCode
    );
  } catch {
    console.error(
      "[admin-login] MFA verification service unavailable."
    );

    return send(res, 503, {
      error: "MFA service is not configured or temporarily unavailable."
    });
  }

  if (!validTotp) {
    await recordAdminLoginFailure(clientKey, "invalid_totp");
    return send(res, 401, {
      error: "Invalid password or authentication code."
    });
  }

  try {
    await reset(ipKey);
  } catch {
    console.error(
      "[admin-login] IP counter reset failed."
    );
  }

  try {
    const token = createSession();

    setSessionCookie(res, token);
    await recordAdminLoginSuccess(clientKey);

    return send(res, 200, {
      success: true
    });
  } catch {
    console.error(
      "[admin-login] Session creation failed."
    );

    return send(res, 503, {
      error: "Could not create admin session."
    });
  }
};
