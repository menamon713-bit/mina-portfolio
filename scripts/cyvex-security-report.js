"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const STATE_DIR = path.join(process.cwd(), ".cyvex-security-state");
const STATE_FILE = path.join(STATE_DIR, "findings.json");
const MAX_TELEGRAM_FINDINGS = 40;

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}
function clean(value, max = 220) {
  return String(value || "Not provided").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").replace(/https?:\/\/[^\s)]+/gi, "[URL]").slice(0, max);
}
function id(parts) {
  return crypto.createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24);
}
function normalizeRunUrl(value) {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.username !== "" ||
      url.password !== "" ||
      url.port !== "" ||
      url.search !== "" ||
      url.hash !== "" ||
      !/^\/[^/]+\/[^/]+\/actions\/runs\/\d+\/?$/.test(url.pathname)
    ) return "GitHub Actions run";
    return url.href;
  } catch {
    return "GitHub Actions run";
  }
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isValidNpmAudit(report) {
  return isRecord(report) &&
    !report.error &&
    isRecord(report.vulnerabilities) &&
    Object.values(report.vulnerabilities).every((item) =>
      isRecord(item) &&
      Array.isArray(item.via) &&
      typeof item.severity === "string" &&
      typeof item.range === "string"
    );
}
function isValidSemgrepReport(report) {
  return isRecord(report) &&
    !report.error &&
    Array.isArray(report.results) &&
    report.results.every((item) =>
      isRecord(item) &&
      typeof item.check_id === "string" &&
      typeof item.path === "string" &&
      isRecord(item.extra)
    ) &&
    (!Object.hasOwn(report, "errors") ||
      (Array.isArray(report.errors) && report.errors.length === 0));
}
function isValidOSVReport(report) {
  return isRecord(report) &&
    !report.error &&
    Array.isArray(report.results) &&
    report.results.every((result) =>
      isRecord(result) &&
      Array.isArray(result.packages) &&
      result.packages.every((pkg) =>
        isRecord(pkg) &&
        isRecord(pkg.package) &&
        Array.isArray(pkg.vulnerabilities)
      )
    ) &&
    (!Object.hasOwn(report, "errors") ||
      (Array.isArray(report.errors) && report.errors.length === 0));
}
function isValidGitleaksReport(report) {
  return Array.isArray(report) &&
    report.every((item) =>
      isRecord(item) &&
      typeof item.Fingerprint === "string" &&
      typeof item.RuleID === "string" &&
      typeof item.File === "string"
    );
}
function normalizeNpm(report) {
  const out = [];
  const vulnerabilities = isRecord(report?.vulnerabilities) ? report.vulnerabilities : {};
  for (const [name, item] of Object.entries(vulnerabilities)) {
    if (!isRecord(item)) continue;
    const advisory = Array.isArray(item.via) ? item.via.find((x) => isRecord(x)) : null;
    const severity = String(item.severity || advisory?.severity || "medium").toLowerCase();
    out.push({
      id: id(["npm", name, advisory?.title || "", item.range || ""]),
      scanner: "npm audit",
      severity: ["critical", "high", "moderate", "medium", "low", "info"].includes(severity) ? severity : "medium",
      title: clean(advisory?.title || "Vulnerable dependency"),
      location: "package: " + clean(name, 100),
      evidence: "Affected range: " + clean(item.range || "not specified", 120),
      remediation: item.fixAvailable ? "Review the proposed compatible update before applying it." : "Review the advisory and upgrade to a patched compatible version."
    });
  }
  return out;
}
function normalizeSemgrep(report) {
  return (Array.isArray(report?.results) ? report.results : []).filter(isRecord).map((item) => {
    const extra = isRecord(item.extra) ? item.extra : {};
    const line = item.start?.line;
    const level = String(extra.severity || "WARNING").toLowerCase();
    return {
      id: id(["semgrep", item.check_id || "", item.path || "", line || 0]),
      scanner: "Semgrep SAST",
      severity: level === "error" ? "high" : level === "warning" ? "medium" : "low",
      title: clean(item.check_id || "Static analysis finding"),
      location: clean(item.path || "unknown file") + (line ? ":" + line : ""),
      evidence: clean(extra.message || "Rule matched; inspect the source location."),
      remediation: "Review the Semgrep rule guidance and validate the finding before changing code."
    };
  });
}
function normalizeOSV(report) {
  const out = [];
  for (const result of (Array.isArray(report?.results) ? report.results : []).filter(isRecord)) {
    for (const pkg of (Array.isArray(result.packages) ? result.packages : []).filter(isRecord)) {
      const meta = isRecord(pkg.package) ? pkg.package : {};
      for (const vuln of (Array.isArray(pkg.vulnerabilities) ? pkg.vulnerabilities : []).filter(isRecord)) {
        const aliases = Array.isArray(vuln.aliases) ? vuln.aliases : [];
        const advisoryId = vuln.id || aliases[0] || "OSV advisory";
        const severityValue = String(vuln.database_specific?.severity || vuln.ecosystem_specific?.severity || "").toLowerCase();
        const severity = ["critical", "high", "medium", "low"].includes(severityValue) ? severityValue : "unknown";
        out.push({
          id: id(["osv", advisoryId, meta.ecosystem || "", meta.name || "", meta.version || ""]),
          scanner: "OSV-Scanner",
          severity,
          title: clean(advisoryId + (vuln.summary ? ": " + vuln.summary : "")),
          location: clean((result.source?.path || "lockfile") + " — " + (meta.name || "unknown package") + "@" + (meta.version || "unknown version")),
          evidence: "Known advisory match from OSV.dev. Ecosystem: " + clean(meta.ecosystem || "unknown", 80) + (aliases.length ? "; aliases: " + clean(aliases.join(", "), 120) : ""),
          remediation: "Check the advisory's affected and fixed version ranges; upgrade to a patched compatible release where available."
        });
      }
    }
  }
  return out;
}
function normalizeGitleaks(report) {
  return (Array.isArray(report) ? report : []).filter(isRecord).map((item) => ({
    id: id(["gitleaks", item.Fingerprint || "", item.RuleID || "", item.File || "", item.StartLine || 0]),
    scanner: "Gitleaks",
    severity: "high",
    title: "Potential secret detected: " + clean(item.Description || item.RuleID || "Secret pattern"),
    location: clean(item.File || "unknown file") + (item.StartLine ? ":" + item.StartLine : ""),
    evidence: "Secret-like pattern matched. The matched value is withheld.",
    remediation: "Verify privately; if real, revoke/rotate the credential and remove it from repository history."
  }));
}
function buildMessages(findings, previous, context, complete) {
  const current = Object.fromEntries(findings.map((item) => [item.id, item]));
  const fresh = findings.filter((item) => !previous[item.id]);
  const fixed = complete ? Object.entries(previous).filter(([key]) => !current[key]).map(([, item]) => item) : [];
  const rank = { critical: 0, high: 1, moderate: 2, medium: 3, low: 4, info: 5 };
  fresh.sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));
  const messages = fresh.map((item) => [
    "M.A.S.H CYVEX — SECURITY FINDING", "Status: NEW",
    "Severity: " + item.severity.toUpperCase(), "Name: " + item.title,
    "Scanner: " + item.scanner, "Location: " + item.location,
    "Evidence: " + item.evidence, "Recommended action: " + item.remediation,
    "Commit: " + context.sha.slice(0, 12), context.runUrl
  ].join("\n"));
  for (const item of fixed) messages.push([
    "M.A.S.H CYVEX — SECURITY RECOVERY",
    "Status: NO LONGER DETECTED (review before closing)",
    "Previous finding: " + clean(item.title), "Severity: " + String(item.severity || "unknown").toUpperCase(),
    "Location: " + clean(item.location), context.runUrl
  ].join("\n"));
  if (!complete) messages.push([
    "M.A.S.H CYVEX — SCANNER WARNING",
    "One or more scanners did not produce a valid report. Previous findings were retained; no issue was marked fixed.",
    "Check the workflow logs and scan artifact.", context.runUrl
  ].join("\n"));
  else if (!messages.length) messages.push([
    "M.A.S.H CYVEX — SECURITY SCAN", "Result: No new findings detected.",
    "Known findings: " + findings.length, "Commit: " + context.sha.slice(0, 12), context.runUrl
  ].join("\n"));
  return { messages, current };
}
function limitMessages(messages, runUrl, max = MAX_TELEGRAM_FINDINGS) {
  const warning = messages.find((message) => message.includes("SCANNER WARNING"));
  const reportMessages = messages.filter((message) => message !== warning);
  if (messages.length <= max) return messages;

  const reserveSlots = warning ? 2 : 1;
  const visibleMessages = reportMessages.slice(0, max - reserveSlots);
  const omittedCount = reportMessages.length - visibleMessages.length;
  const summaryMessage = [
    "M.A.S.H CYVEX — ADDITIONAL NOTIFICATIONS",
    "Additional notifications omitted from Telegram: " + omittedCount,
    "The complete finding set is retained in the workflow artifact.",
    normalizeRunUrl(runUrl)
  ].join("\n");

  return [...visibleMessages, summaryMessage, ...(warning ? [warning] : [])];
}

async function sendTelegram(message) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const rawIds = process.env.TELEGRAM_CHAT_IDS;
  if (typeof token !== "string" || !/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(token)) throw new Error("TELEGRAM_BOT_TOKEN is missing or invalid in GitHub Actions secrets.");
  if (typeof rawIds !== "string") throw new Error("TELEGRAM_CHAT_IDS is missing in GitHub Actions secrets.");
  const ids = [...new Set(rawIds.split(",").map((x) => x.trim()))];
  if (!ids.length || ids.length > 5 || ids.some((x) => !/^-?\d{5,20}$/.test(x))) throw new Error("TELEGRAM_CHAT_IDS has an invalid format.");
  for (const chatId of ids) {
    let delivered = false;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: message.slice(0, 3500),
            disable_web_page_preview: true
          }),
          signal: AbortSignal.timeout(10000)
        });
        const data = await response.json().catch(() => null);

        if (!response.ok || data?.ok !== true) {
          throw new Error("Telegram delivery failed.");
        }

        delivered = true;
        break;
      } catch {
        if (attempt === 3) {
          throw new Error("Telegram delivery failed after three attempts; response details withheld.");
        }

        await new Promise(resolve => setTimeout(resolve, attempt * 1000));
      }
    }

    if (!delivered) {
      throw new Error("Telegram delivery failed; response details withheld.");
    }
  }
}
async function main() {
  const npm = readJson(path.join("scanner-output", "npm-audit.json"));
  const semgrep = readJson(path.join("scanner-output", "semgrep.json"));
  const gitleaks = readJson(path.join("scanner-output", "gitleaks.json"));
  const osv = readJson(path.join("scanner-output", "osv.json"));
  const complete = isValidNpmAudit(npm) &&
    isValidSemgrepReport(semgrep) &&
    isValidOSVReport(osv) &&
    isValidGitleaksReport(gitleaks);
  const findings = complete
    ? [...new Map([...normalizeNpm(npm), ...normalizeSemgrep(semgrep), ...normalizeOSV(osv), ...normalizeGitleaks(gitleaks)].map((x) => [x.id, x])).values()]
    : [...new Map([
        ...normalizeNpm(isRecord(npm) && isRecord(npm.vulnerabilities) ? npm : { vulnerabilities: {} }),
        ...normalizeSemgrep(semgrep && Array.isArray(semgrep.results) ? semgrep : { results: [] }),
        ...normalizeOSV(osv && Array.isArray(osv.results) ? osv : { results: [] }),
        ...normalizeGitleaks(Array.isArray(gitleaks) ? gitleaks : [])
      ].map((x) => [x.id, x])).values()];
  let previous = readJson(STATE_FILE);
  if (!previous || typeof previous !== "object" || Array.isArray(previous)) previous = {};
  const context = {
    sha: clean(process.env.GITHUB_SHA || "unknown", 64),
    runUrl: normalizeRunUrl(process.env.GITHUB_RUN_URL || "")
  };
  const { messages, current } = buildMessages(findings, previous, context, complete);
  const nextState = complete ? current : { ...previous, ...current };
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(nextState, null, 2), { mode: 0o600 });
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_IDS) {
    console.error("Telegram delivery skipped: add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_IDS to GitHub Actions repository secrets. Scan reports remain available as artifacts.");
    console.log(JSON.stringify({ complete, findings: findings.length, notifications: "not_configured" }));
    // Fork pull requests do not receive repository secrets by design.
    if (process.env.GITHUB_EVENT_NAME !== "pull_request") {
      process.exitCode = 1;
    }
    return;
  }
  const deliver = limitMessages(messages, process.env.GITHUB_RUN_URL || "");
  for (const message of deliver) await sendTelegram(message);
  const summaryIncluded = deliver.some((message) => message.includes("ADDITIONAL NOTIFICATIONS"));
  console.log(JSON.stringify({
    complete,
    findings: findings.length,
    notificationsSent: deliver.length,
    notificationsDeferred: Math.max(0, messages.length - deliver.length + (summaryIncluded ? 1 : 0))
  }));
}
if (require.main === module) main().catch((error) => {
  console.error("[cyvex-security-report] " + clean(error.message, 220));
  process.exitCode = 1;
});
module.exports = {
  normalizeNpm, normalizeSemgrep, normalizeOSV, normalizeGitleaks,
  normalizeRunUrl, isValidNpmAudit, isValidSemgrepReport,
  isValidOSVReport, isValidGitleaksReport, buildMessages, limitMessages
};
