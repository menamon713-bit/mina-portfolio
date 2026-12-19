# Security audit report — 2026-12-19

Scope: GitHub branch `security-audit`, Neon audit branch `br-sparkling-cherry-b9xhtzx7`, production Vercel metadata. Production code and database were not modified.

## Verified

- Neon production snapshot `pre-security-hardening-2026-12-19` exists (snapshot `snap-blue-voice-b9ceup01`).
- Snapshot restore test succeeded into isolated branch `br-frosty-shape-b9dmhzsx` with `finalize=false`. The restored branch accepted SQL connections; its public/private table inventory exactly matched production (13 tables).
- On the Neon security-audit branch, all 14 application tables in `public`/`private` have both RLS and FORCE RLS enabled. The private nonce table has no RLS policies and is not accessible to the runtime role by the previously executed privilege checks.
- Runtime role is not a superuser, does not have BYPASSRLS/CREATEDB/CREATEROLE, and prior runtime tests confirmed it sees no contact messages or audit-log rows and cannot read admin secrets or TRUNCATE project rows. A read-only privilege check confirms it has a table-level SELECT grant on `contact_messages`; row visibility is restricted by RLS, so this is not equivalent to unrestricted data access.
- Admin HMAC token replay prevention migration exists on this branch and the prior transaction-scoped replay tests passed.
- Reviewed admin API route guards: admin routes use authentication; write routes also apply same-origin checks and the write guard (login has its own origin, body, MFA, and rate-limit checks).
- Reviewed identified frontend `innerHTML` sinks in `projects.js` and `dashboard.js`: dynamic record fields are passed through `escapeHTML`; static template strings contain no user-supplied content. This is a source review, not a browser-based XSS penetration test.
- Session handling uses signed, expiring, versioned session cookies with HttpOnly, Secure, SameSite=Strict, server-side revocation lookup, and fail-closed behavior when the revocation service is unavailable.
- TOTP accepted steps are claimed atomically through Redis SET NX; the MFA service failure path returns unavailable rather than bypassing MFA.

## Findings / work remaining

1. **Resolved on the audit branch:** admin mutations to `site_content`, `site_pages`, `site_skills`, `site_social_links`, and `site_seo` now create audit records through database triggers in the same transaction. `site_profile` updates are also covered. This makes the data change fail/roll back if its audit insert fails. Trigger behavior was exercised with insert/update/delete on an isolated test page and an update on the audit branch profile; test log rows were removed afterward. The read-only posture check confirms six audited tables and the runtime role's required INSERT/EXECUTE privileges. Project and contact-message mutations retain their existing atomic CTE audit inserts; general settings retain their existing atomic audit CTE.
2. Vercel environment metadata still contains the legacy `ADMIN_PASSWORD` key for both Production and Preview. Code uses `ADMIN_PASSWORD_HASH`; the legacy key should be removed in Vercel UI. The available Vercel account actions in this audit session expose no delete-environment-variable operation, so it was not altered.
3. `x-forwarded-for` is the sole client-IP source and comma-separated proxy chains are rejected. Its trust boundary must be verified against Vercel's actual request-header behavior before claiming IP spoofing resistance.
4. Public Neon connectivity remains enabled. It was not restricted because the deployed Vercel egress IP allowlist is not established; changing it could break production connectivity.
5. Live HTTP checks of `/api/health` and `/api/admin/session` could not be completed: the endpoint was inaccessible from the available network probes.
6. A complete browser-based XSS test, dependency vulnerability scan, full API integration test suite, and restore drill against application behavior remain outstanding.
7. The Neon production branch is not marked protected; the current account/plan rejected the protection change.

8. The atomic audit trigger migration is applied only to the isolated Neon security-audit branch and committed as `db/migrations/20261219_atomic_admin_audit_triggers.sql`. The latest Vercel preview build for commit `b651b055ad9bcc70ec3dc8e968d136982298fff6` reached READY; this is a build result, not a full authenticated API integration test.\n\n## Deployment boundary

The latest production deployment remains on GitHub `main`; the security branch has not been merged or deployed. No production database schema, Vercel environment value, or production deployment was changed during this audit.

## Assessment

This report records verified controls and unresolved items; it is not a penetration-test certification and does not establish a numeric security score or guarantee absence of vulnerabilities.

- Added `db/tests/security_posture_checks.sql` and executed its equivalent read-only query on the isolated audit branch: 14 public/private base tables counted (including the nonce table), all had RLS+FORCE RLS; no table grants to PUBLIC/anon/authenticated; runtime role cannot create in either schema, truncate projects, or access private admin/nonce tables. The query confirms the runtime SELECT grant on `contact_messages`, which must be interpreted together with its RLS policy.
