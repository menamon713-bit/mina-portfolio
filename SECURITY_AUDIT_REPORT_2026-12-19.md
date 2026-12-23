# Security audit report — 2026-12-19

Scope: GitHub branch `security-audit`, Neon audit branch `br-sparkling-cherry-b9xhtzx7`, production Vercel metadata. Production code and database were not modified.

## Verified

- Neon production snapshot `pre-security-hardening-2026-12-19` exists (snapshot `snap-blue-voice-b9ceup01`).
- Snapshot restore test succeeded into isolated branch `br-frosty-shape-b9dmhzsx` with `finalize=false`. The restored branch accepted SQL connections; its public/private table inventory exactly matched production (13 tables). A follow-up read-only check confirmed all 13 restored tables still have RLS and FORCE RLS enabled. Running a query as `mash_app_runtime` on the restored branch returned six visible projects, zero visible contact messages, and zero visible audit rows. The role has a table-level SELECT grant on contact messages, but RLS hides all rows. The restored snapshot predates the later nonce-table migration, so absence of `private.admin_token_nonces` on that restore branch is expected. This validates database-level restore and runtime visibility, not full application/API behavior.
- On the Neon security-audit branch, all 14 application tables in `public`/`private` have both RLS and FORCE RLS enabled. The private nonce table has no RLS policies and is not accessible to the runtime role by the previously executed privilege checks.
- Runtime role is not a superuser, does not have BYPASSRLS/CREATEDB/CREATEROLE, and prior runtime tests confirmed it sees no contact messages or audit-log rows and cannot read admin secrets or TRUNCATE project rows. A read-only privilege check confirms it has a table-level SELECT grant on `contact_messages`; row visibility is restricted by RLS, so this is not equivalent to unrestricted data access.
- Admin HMAC token replay prevention migration exists on this branch and the prior transaction-scoped replay tests passed.
- Reviewed admin API route guards: admin routes use authentication; write routes also apply same-origin checks and the write guard (login has its own origin, body, MFA, and rate-limit checks).
- Reviewed identified frontend HTML sinks across `dashboard.js`, `projects.js`, `security-settings.js`, `seo.js`, and `social.js`: dynamic record fields in the inspected templates are escaped with `escapeHTML`, while state-derived CSS classes use fixed allowlisted mappings/booleans. `public-pages.js` creates link nodes using HTTPS-only parsing, `textContent`, and `noopener noreferrer`; external social links are restricted to platform-specific HTTPS host allowlists. `script.js` and `public-data.js` validate URL schemes and reject credential-bearing URLs. This is a source review, not a browser-based XSS penetration test.
- Session handling uses signed, expiring, versioned session cookies with HttpOnly, Secure, SameSite=Strict, server-side revocation lookup, and fail-closed behavior when the revocation service is unavailable.
- TOTP accepted steps are claimed atomically through Redis SET NX; the MFA service failure path returns unavailable rather than bypassing MFA.

## Findings / work remaining

1. **Resolved on the audit branch:** admin mutations to `site_content`, `site_pages`, `site_skills`, `site_social_links`, and `site_seo` now create audit records through database triggers in the same transaction. `site_profile` updates are also covered. This makes the data change fail/roll back if its audit insert fails. Trigger behavior was exercised with insert/update/delete on an isolated test page and an update on the audit branch profile; test log rows were removed afterward. The read-only posture check confirms six audited tables and the runtime role's required INSERT/EXECUTE privileges. Project and contact-message mutations retain their existing atomic CTE audit inserts; general settings retain their existing atomic audit CTE.
2. Vercel environment metadata still contains the legacy `ADMIN_PASSWORD` key for both Production and Preview. Code uses `ADMIN_PASSWORD_HASH`; the legacy key should be removed in Vercel UI. The available Vercel account actions in this audit session expose no delete-environment-variable operation, so it was not altered.
3. `x-forwarded-for` is the sole client-IP source and comma-separated proxy chains are rejected. Vercel's current request-header documentation states that it overwrites this header with the public client IP to prevent spoofing. This supports the current direct-to-Vercel deployment assumption; if an external proxy is placed in front of Vercel, rate limits may see the proxy IP and the trust boundary must be reviewed again. Source: [Vercel request headers](https://vercel.com/docs/headers/request-headers).
4. Public Neon connectivity remains enabled. It was not restricted because the deployed Vercel egress IP allowlist is not established; changing it could break production connectivity.
5. Live HTTP checks of `/api/health` and `/api/admin/session` could not be completed: the endpoint was inaccessible from the available network probes.
6. A complete browser-based XSS test and end-to-end authenticated admin API integration suite remain outstanding. Handler-level contact endpoint regression tests were added for cross-origin rejection, proxy-chain rejection, and unsupported methods. Added Node built-in regression tests for client-IP parsing, signed admin-session tamper detection and same-origin checks, and rate-limit atomic/fail-closed behavior. Added `.github/workflows/security-tests.yml` to run these tests and `npm audit` on `security-audit` pushes and pull requests. GitHub Actions run `50430475396` on commit `ad8e8143113f82d3ee8c1a32430f81c40e04ffe5` completed successfully. Node.js setup, npm lockfile generation, dependency installation, all security regression tests, and `npm audit --omit=dev --audit-level=high` all passed. The earlier failed run `50429901280` stopped before tests because `actions/setup-node` was configured to cache npm without a lockfile; the corrected workflow no longer depends on a pre-existing lockfile and generates one in CI before `npm ci`.
7. The Neon production branch is not marked protected; the current account/plan rejected the protection change.

8. The atomic audit trigger migration is applied only to the isolated Neon security-audit branch and committed as `db/migrations/20261219_atomic_admin_audit_triggers.sql`. The latest Vercel preview deployment currently reported for `security-audit` is READY at `https://mina-portfolio-nb3v555gr-menamon713-2745.vercel.app`, but its deployed commit is `c589fa3826dccf497a6e471e38a283730397ba06`, which predates the newly added regression tests. This is a build result, not a full authenticated API integration test.\n\n## Deployment boundary

The latest production deployment remains on GitHub `main`; the security branch has not been merged or deployed. No production database schema, Vercel environment value, or production deployment was changed during this audit.

## Assessment

This report records verified controls and unresolved items; it is not a penetration-test certification and does not establish a numeric security score or guarantee absence of vulnerabilities.

- Added `db/tests/security_posture_checks.sql` and executed its equivalent read-only query on the isolated audit branch: 14 public/private base tables counted (including the nonce table), all had RLS+FORCE RLS; no table grants to PUBLIC/anon/authenticated; runtime role cannot create in either schema, truncate projects, or access private admin/nonce tables. The query confirms the runtime SELECT grant on `contact_messages`, which must be interpreted together with its RLS policy.

## New regression test coverage

- `tests/client-ip.test.js`: IPv4/IPv6 normalization, IPv4-mapped IPv6, trusted Vercel header selection, and malformed/chained header rejection.
- `tests/admin-auth.test.js`: signed MFA session verification, tamper rejection, and exact HTTPS same-origin enforcement.
- `tests/rate-limit.test.js`: atomic consume behavior, one-time claim response, fail-closed service outage, and input validation.
- `.github/workflows/security-tests.yml`: Node 22 test execution plus production dependency audit. Execution status remains unverified because no matching Actions run was returned.
