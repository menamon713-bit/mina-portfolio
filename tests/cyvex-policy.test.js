"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluate } = require("../scripts/enforce-cyvex-policy");

const clean = {
  npm: { vulnerabilities: {} },
  osv: { results: [] },
  semgrep: { results: [] },
  gitleaks: []
};

test("clean scanner reports pass the policy", () => {
  assert.deepEqual(evaluate(clean), { blocking: [], warnings: [] });
});

test("high and critical production dependency advisories block the build", () => {
  const result = evaluate({
    ...clean,
    npm: { vulnerabilities: { example: { severity: "high" } } }
  });
  assert.equal(result.blocking.length, 1);
  assert.match(result.blocking[0], /npm audit: example/);
});

test("any known OSV advisory blocks the build", () => {
  const result = evaluate({
    ...clean,
    osv: { results: [{ packages: [{ package: { name: "example", version: "1.0.0" }, vulnerabilities: [{ id: "GHSA-example" }] }] }] }
  });
  assert.equal(result.blocking.length, 1);
  assert.match(result.blocking[0], /GHSA-example/);
});

test("high severity Semgrep findings block the build", () => {
  const result = evaluate({
    ...clean,
    semgrep: { results: [{ check_id: "javascript.security.rule", path: "app.js", extra: { severity: "ERROR" } }] }
  });
  assert.equal(result.blocking.length, 1);
  assert.match(result.blocking[0], /javascript.security.rule/);
});

test("any detected secret blocks the build", () => {
  const result = evaluate({
    ...clean,
    gitleaks: [{ RuleID: "generic-api-key", File: "config.js" }]
  });
  assert.equal(result.blocking.length, 1);
  assert.match(result.blocking[0], /generic-api-key/);
});

test("lower-severity npm and Semgrep findings remain visible as warnings", () => {
  const result = evaluate({
    ...clean,
    npm: { vulnerabilities: { example: { severity: "low" } } },
    semgrep: { results: [{ check_id: "style.rule", path: "app.js", extra: { severity: "WARNING" } }] }
  });
  assert.equal(result.blocking.length, 0);
  assert.equal(result.warnings.length, 2);
});
