# CYVEX Security Scanner

The `CYVEX Security Scanner` workflow runs on pushes and pull requests targeting `main`, once daily, and on manual dispatch.

## Included checks

- **npm audit**: known advisories affecting production dependencies.
- **OSV-Scanner v2.8.0**: checks discovered dependency lockfiles against the OSV.dev vulnerability database, including CVE/GHSA aliases where available.
- **Semgrep**: JavaScript/Node.js static-analysis rules.
- **Gitleaks**: secret-pattern detection across repository history.

The workflow stores the full previous finding fingerprint set in a GitHub Actions cache. Telegram delivery is capped per run to avoid flooding; the report state itself is not truncated, and a summary reports the number of deferred notifications. OSV-Scanner v2.8.1 and Gitleaks v8.30.1 are pinned by container digest; Semgrep is pinned to 1.190.0. Scanner reports are schema-validated, stale report files are removed before each run, and missing, malformed, or scanner-error reports fail the job. OSV-Scanner scans the repository's committed `package-lock.json` alongside supported dependency manifests. `npm ci` installs the exact versions recorded in that lockfile for the CI audit; this still does not independently prove which package set is present in an already deployed Vercel build. It sends Telegram notifications for newly detected findings and findings no longer detected. Finding messages include scanner, severity, title, file/package and line where available, evidence with secret values withheld, remediation guidance, commit, and run link.

## Required GitHub Actions secrets

The scanner uses the existing Telegram bot, but GitHub Actions cannot read Vercel environment variables. Add these two values under **Repository → Settings → Secrets and variables → Actions → New repository secret**:

- `TELEGRAM_BOT_TOKEN`: the existing bot token.
- `TELEGRAM_CHAT_IDS`: the permitted numeric chat ID(s), comma-separated.

Do not put secret values in source code, workflow files, issues, or chat messages. Do not use the webhook secret or admin password for these fields.

Until both Actions secrets are configured, scans still run and their JSON outputs are uploaded as a 14-day workflow artifact, but Telegram delivery is explicitly skipped and the workflow log reports the missing configuration.

## Interpretation

OSV matches are dependency/advisory matches that require checking affected version ranges and reachability; they do not by themselves prove that a vulnerable code path is exploitable. Scanner matches require triage, not automatic proof of an exploitable vulnerability. Gitleaks deliberately never includes the matched secret value in Telegram. A finding marked no longer detected should be reviewed before declaring the issue fixed.

This is a defensive, non-invasive repository scan. It does not exploit the live website, test authenticated admin flows, or guarantee detection of every vulnerability.
