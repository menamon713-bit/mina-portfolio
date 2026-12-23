"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeOSV, normalizeGitleaks, normalizeRunUrl,
  isValidNpmAudit, isValidSemgrepReport, isValidOSVReport,
  isValidGitleaksReport, buildMessages, limitMessages
} = require("../scripts/cyvex-security-report");

test("workflow links are preserved only for valid GitHub Actions run URLs", () => {
  const valid = "https://github.com/example/project/actions/runs/123456";
  assert.equal(normalizeRunUrl(valid), valid);
  assert.equal(normalizeRunUrl("https://attacker.example/path"), "GitHub Actions run");
  assert.equal(normalizeRunUrl("https://user@github.com/example/project/actions/runs/123456"), "GitHub Actions run");
  assert.equal(normalizeRunUrl("https://github.com:8443/example/project/actions/runs/123456"), "GitHub Actions run");
  assert.equal(normalizeRunUrl("https://github.com/example/project/actions/runs/123456?redirect=evil"), "GitHub Actions run");
  assert.equal(normalizeRunUrl("javascript:alert(1)"), "GitHub Actions run");
  assert.equal(normalizeRunUrl("not a URL"), "GitHub Actions run");
});

test("npm audit report validation rejects malformed vulnerability structures", () => {
  assert.equal(isValidNpmAudit({ vulnerabilities: {} }), true);
  assert.equal(isValidNpmAudit({ vulnerabilities: [] }), false);
  assert.equal(isValidNpmAudit({ error: { code: "AUDIT_UNAVAILABLE" }, vulnerabilities: {} }), false);
  assert.equal(isValidNpmAudit({ vulnerabilities: { "bad-package": null } }), false);
  assert.equal(isValidNpmAudit({
    vulnerabilities: {
      "example-package": {
        via: [{ title: "Example advisory" }],
        severity: "high",
        range: "<2.0.0"
      }
    }
  }), true);
});

test("Telegram notification cap preserves a scanner warning and reports every omitted message", () => {
  const messages = Array.from({ length: 45 }, (_, index) => "finding-" + index);
  messages.push("M.A.S.H CYVEX — SCANNER WARNING");
  const limited = limitMessages(messages, "https://github.com/example/project/actions/runs/123456");
  assert.equal(limited.length, 40);
  assert.equal(limited.at(-1), "M.A.S.H CYVEX — SCANNER WARNING");
  assert.match(limited.at(-2), /Additional notifications omitted from Telegram: 7/);
});

test("Telegram notification cap reports omitted recovery messages even without scanner warnings", () => {
  const messages = Array.from({ length: 45 }, (_, index) => "recovery-" + index);
  const limited = limitMessages(messages, "https://github.com/example/project/actions/runs/123456");
  assert.equal(limited.length, 40);
  assert.match(limited.at(-1), /Additional notifications omitted from Telegram: 6/);
});

test("scanner report validators reject incomplete finding records", () => {
  assert.equal(isValidSemgrepReport({ results: [] }), true);
  assert.equal(isValidSemgrepReport({ results: [null] }), false);
  assert.equal(isValidSemgrepReport({ results: [{ check_id: "rule", path: "a.js", extra: {} }], errors: [] }), true);
  assert.equal(isValidSemgrepReport({ results: [], errors: [{ message: "parse failure" }] }), false);
  assert.equal(isValidSemgrepReport({ error: "scanner failed", results: [] }), false);

  assert.equal(isValidOSVReport({ results: [] }), true);
  assert.equal(isValidOSVReport({ error: "scanner failed", results: [] }), false);
  assert.equal(isValidOSVReport({ results: [{ packages: [{}] }] }), false);
  assert.equal(isValidOSVReport({ results: [{ packages: [{ package: {}, vulnerabilities: [] }] }] }), true);

  assert.equal(isValidGitleaksReport([]), true);
  assert.equal(isValidGitleaksReport([null]), false);
  assert.equal(isValidGitleaksReport([{ Fingerprint: "f", RuleID: "key", File: "config.js" }]), true);
});

test("OSV advisories are normalized with package, version, aliases, and severity", () => {
  const findings = normalizeOSV({
    results: [{
      source: { path: "/repo/package-lock.json", type: "lockfile" },
      packages: [{
        package: { name: "example-package", version: "1.2.3", ecosystem: "npm" },
        vulnerabilities: [{
          id: "GHSA-abcd-1234-efgh",
          aliases: ["CVE-2026-12345"],
          summary: "Example advisory",
          database_specific: { severity: "HIGH" }
        }]
      }]
    }]
  });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "high");
  assert.match(findings[0].title, /GHSA-abcd-1234-efgh/);
  assert.match(findings[0].location, /example-package@1.2.3/);
  assert.match(findings[0].evidence, /CVE-2026-12345/);
});

test("finding history keeps every result rather than truncating at the notification limit", () => {
  const findings = Array.from({ length: 75 }, (_, index) => ({
    id: "finding-" + index,
    scanner: "test",
    severity: "low",
    title: "Finding " + index,
    location: "file-" + index,
    evidence: "test evidence",
    remediation: "review"
  }));
  const previous = Object.fromEntries(findings.map((item) => [item.id, item]));
  const result = buildMessages(findings, previous, { sha: "abcdef0123456789", runUrl: "workflow" }, true);
  assert.equal(Object.keys(result.current).length, 75);
  assert.equal(result.messages.length, 1);
  assert.match(result.messages[0], /SECURITY SCAN/);
  assert.match(result.messages[0], /Known findings: 75/);
});

test("incomplete scan retains prior findings and never marks them recovered", () => {
  const previous = {
    old: { id: "old", title: "Prior finding", severity: "high", location: "api/file.js" }
  };
  const result = buildMessages([], previous, { sha: "abcdef0123456789", runUrl: "workflow" }, false);
  assert.equal(result.current && Object.keys(result.current).length, 0);
  assert.equal(result.messages.some((message) => message.includes("SECURITY RECOVERY")), false);
  assert.equal(result.messages.some((message) => message.includes("SCANNER WARNING")), true);
});

test("Gitleaks normalization never includes a matched secret value", () => {
  const findings = normalizeGitleaks([{
    Fingerprint: "fingerprint",
    RuleID: "generic-api-key",
    File: "config.js",
    StartLine: 12,
    Description: "API key",
    Secret: "do-not-disclose-this"
  }]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].evidence.includes("do-not-disclose-this"), false);
  assert.equal(JSON.stringify(findings).includes("do-not-disclose-this"), false);
});
