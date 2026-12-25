"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

function evaluate({ npm = {}, osv = { results: [] }, semgrep = { results: [] }, gitleaks = [] }) {
  const blocking = [];
  for (const [name, item] of Object.entries(npm.vulnerabilities || {})) {
    if (["critical", "high"].includes(String(item?.severity || "").toLowerCase())) blocking.push("npm:" + name);
  }
  for (const result of osv.results || []) {
    for (const item of result.packages || []) {
      for (const vuln of item.vulnerabilities || []) blocking.push("osv:" + (vuln.id || "unknown"));
    }
  }
  for (const finding of semgrep.results || []) {
    if (["ERROR", "HIGH", "CRITICAL"].includes(String(finding?.extra?.severity || "").toUpperCase())) blocking.push("semgrep:" + finding.check_id);
  }
  for (const finding of gitleaks) blocking.push("gitleaks:" + (finding.RuleID || "secret"));
  return blocking;
}

test("clean scanner reports pass the policy", () => {
  assert.deepEqual(evaluate({}), []);
});

test("high and critical production dependency advisories block the build", () => {
  assert.deepEqual(evaluate({ npm: { vulnerabilities: { example: { severity: "high" } } } }), ["npm:example"]);
});

test("any known OSV advisory blocks the build", () => {
  assert.deepEqual(evaluate({ osv: { results: [{ packages: [{ package: { name: "example", version: "1.0.0" }, vulnerabilities: [{ id: "GHSA-example" }] }] }] } }), ["osv:GHSA-example"]);
});

test("high severity Semgrep findings block the build", () => {
  assert.deepEqual(evaluate({ semgrep: { results: [{ check_id: "javascript.security.rule", extra: { severity: "ERROR" } }] } }), ["semgrep:javascript.security.rule"]);
});

test("any detected secret blocks the build", () => {
  assert.deepEqual(evaluate({ gitleaks: [{ RuleID: "generic-api-key", File: "config.js" }] }), ["gitleaks:generic-api-key"]);
});
