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

function evaluate({ npm, osv, semgrep, gitleaks }) {
  const blocking = [];
  const warnings = [];

  for (const [name, item] of Object.entries(npm.vulnerabilities || {})) {
    const severity = String(item?.severity || "unknown").toLowerCase();
    if (["critical", "high"].includes(severity)) blocking.push("npm audit: " + name + " (" + severity + ")");
    else if (["moderate", "medium", "low"].includes(severity)) warnings.push("npm audit: " + name + " (" + severity + ")");
  }

  for (const result of osv.results || []) {
    for (const item of result?.packages || []) {
      for (const vulnerability of item?.vulnerabilities || []) {
        const pkg = item?.package || {};
        blocking.push("OSV: " + String(pkg.name || "unknown") + "@" + String(pkg.version || "unknown") +
          " (" + String(vulnerability.id || "advisory") + ")");
      }
    }
  }

  for (const finding of semgrep.results || []) {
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
    blocking.push("Gitleaks: " + String(finding?.RuleID || "potential secret").slice(0, 100) +
      " in " + String(finding?.File || "unknown file").slice(0, 180) +
      (finding?.StartLine ? ":" + finding.StartLine : ""));
  }

  return { blocking, warnings };
}

function main() {
  const reports = {
    npm: readReport("npm-audit.json"),
    osv: readReport("osv.json"),
    semgrep: readReport("semgrep.json"),
    gitleaks: readReport("gitleaks.json")
  };
  if (!reports.npm?.vulnerabilities || !Array.isArray(reports.osv?.results) ||
      !Array.isArray(reports.semgrep?.results) || !Array.isArray(reports.gitleaks)) {
    throw new Error("Scanner report structure is invalid.");
  }

  const { blocking, warnings } = evaluate(reports);
  for (const warning of warnings) process.stdout.write("WARNING: " + warning + "\n");

  if (blocking.length) {
    process.stderr.write("CYVEX security policy blocked this run (" + blocking.length + " finding(s)).\n");
    for (const item of blocking) process.stderr.write("- " + item + "\n");
    process.exitCode = 1;
    return;
  }
  process.stdout.write("CYVEX security policy passed. No blocking findings.\n");
}

if (require.main === module) {
  try { main(); }
  catch (error) {
    process.stderr.write("CYVEX security policy could not complete: " + String(error.message || "unknown error") + "\n");
    process.exitCode = 1;
  }
}

module.exports = { evaluate, main };
