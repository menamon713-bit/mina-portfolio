"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {
  isValidNpmAudit,
  isValidOSVReport,
  isValidSemgrepReport,
  isValidGitleaksReport
} = require("./cyvex-security-report");

const reports = [
  ["npm-audit.json", isValidNpmAudit],
  ["osv.json", isValidOSVReport],
  ["semgrep.json", isValidSemgrepReport],
  ["gitleaks.json", isValidGitleaksReport]
];

let failed = false;

for (const [filename, validate] of reports) {
  const reportPath = path.join("scanner-output", filename);
  try {
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    if (!validate(report)) {
      throw new Error("unexpected report structure or scanner-reported errors");
    }
    process.stdout.write("VALID: " + reportPath + "\n");
  } catch (error) {
    failed = true;
    process.stderr.write("INVALID OR MISSING: " + reportPath + " - " + error.message + "\n");
  }
}

if (failed) process.exitCode = 1;
