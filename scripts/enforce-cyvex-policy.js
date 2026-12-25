"use strict";

const fs = require("node:fs");
const path = require("node:path");

function readReport(name) {
  const file = path.join("scanner-output", name);
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    throw new Error("Required scanner report is missing or invalid: " + name);
  }
}

const npm = readReport("npm-audit.json");
const osv = readReport("osv.json");
const semgrep = readReport("semgrep.json");
const gitleaks = readReport("gitleaks.json");

if (!npm || typeof npm !== "object" || !npm.vulnerabilities || typeof npm.vulnerabilities !== "object") {
  throw new Error("npm audit report structure is invalid.");
}
if (!osv || !Array.isArray(osv.results)) {
  throw new Error("OSV report structure is invalid.");
}
if (!semgrep || !Array.isArray(semgrep.results)) {
  throw new Error("Semgrep report structure is invalid.");
}
if (!Array.isArray(gitleaks)) {
  throw new Error("Gitleaks report structure is invalid.");
}

const blocking = [];
const warnings = [];

for (const [name, item] of Object.entries(npm.vulnerabilities)) {
  const severity = String(item?.severity || "unknown").toLowerCase();
  if (["critical", "high"].includes(severity)) {
    blocking.push("npm audit: " + name + " (" + severity + ")");
  } else if (["moderate", "medium", "low"].includes(severity)) {
    warnings.push("npm audit: " + name + " (" + severity + ")");
  }
}

for (const result of osv.results) {
  for (const item of result?.packages || []) {
    for (const vulnerability of item?.vulnerabilities || []) {
      const pkg = item?.package || {};
      blocking.push("OSV: " + String(pkg.name || "unknown") + "@" + String(pkg.version || "unknown") +
        " (" + String(vulnerability.id || "advisory") + ")");
    }
  }
}

for (const finding of semgrep.results) {
  const severity = String(finding?.extra?.severity || "WARNING").toUpperCase();
  if (["ERROR", "HIGH", "CRITICAL"].includes(severity)) {
    blocking.push("Semgrep: " + String(finding?.check_id || "security finding") +
      " at " + String(finding?.path || "unknown") +
      (finding?.start?.line ? ":" + finding.start.line : ""));
  } else {
    warnings.push("Semgrep: " + String(finding?.check_id || "finding") +
      " at " + String(finding?.path || "unknown"));
  }
}

for (const finding of gitleaks) {
  blocking.push("Gitleaks: potential secret in " + String(finding?.File || "unknown file") +
    (finding?.StartLine ? ":" + finding.StartLine : ""));
}

for (const warning of warnings) {
  process.stdout.write("WARNING: " + warning + "\n");
}

if (blocking.length) {
  process.stderr.write("CYVEX security policy blocked this run (" + blocking.length + " finding(s)).\n");
  for (const item of blocking) process.stderr.write("- " + item + "\n");
  process.exitCode = 1;
} else {
  process.stdout.write("CYVEX security policy passed. No blocking findings.\n");
}

module.exports = { blocking, warnings };
