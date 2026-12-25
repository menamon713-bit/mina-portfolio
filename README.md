# M.A.S.H CYVEX — Portfolio

Arabic-first, bilingual personal portfolio and project website for M.A.S.H CYVEX.

**Production:** https://mina-portfolio-pied.vercel.app

## Overview

The site is a serverless portfolio with database-backed content and projects, an admin dashboard, and API endpoints deployed on Vercel. PostgreSQL is hosted on Neon. Public API requests use rate limiting, and the admin area uses password and TOTP-based authentication.

## Main capabilities

- Arabic-first RTL interface with English support.
- Dynamic profile, skills, social links, content, pages, SEO metadata, and projects.
- Admin dashboard and protected management APIs.
- Admin login throttling and security event notifications through Telegram.
- Read-only Telegram project monitor for website and database health.
- Security headers configured through `vercel.json`.
- GitHub Actions security scanning for dependencies, source code patterns, and exposed secrets, plus Dependabot updates.

## Technology

- Next.js App Router, React, and TypeScript on Vercel (Node.js 24 LTS).
- Next Pages API route adapters preserve the existing API contracts.
- Neon serverless PostgreSQL via `@neondatabase/serverless`.
- Redis-compatible service for rate limiting and one-time claims.
- Telegram Bot API for notifications and read-only monitoring.
- GitHub Actions and Dependabot.

## Repository layout

```text
app/                 Next.js App Router UI
pages/api/           Next-compatible API route adapters
server/legacy-api/   Shared authentication, database, rate-limit and monitoring code
public/              Preserved admin dashboard, static assets, and legacy site files
db/migrations/       Reviewed SQL migrations (not auto-applied)
docs/                Operational documentation
.github/workflows/   CI security and syntax checks
```

## Environment configuration

Configure secrets in Vercel Environment Variables. Never commit secret values.

The application uses existing production configuration including database and admin authentication settings. Telegram features use:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_IDS`
- `TELEGRAM_WEBHOOK_SECRET`
- Optional: `SITE_BASE_URL`

The Telegram monitor reads the Production `DATABASE_URL` and expects the PostgreSQL runtime role `mash_app_runtime`.

## Telegram monitor

The webhook endpoint is:

`/api/telegram/webhook`

Supported commands: `/start`, `/help`, `/status`, `/health`, `/site`, `/database`, and `/security`.

The bot is read-only. It does not deploy, edit repository files, or write to the database. It does not yet provide Vercel deployment history or GitHub activity. See [docs/telegram-project-monitor.md](docs/telegram-project-monitor.md) for Production setup and webhook registration.

## Security notes

- Do not expose tokens, database URLs, session cookies, passwords, TOTP secrets, or raw personal data.
- Admin login alerts use a truncated SHA-256 client fingerprint rather than logging raw client IP addresses.
- Database migration files are reviewed artifacts; adding a migration file does not apply it to Neon.
- The SEO policy migration in `db/migrations/` must be separately reviewed and applied to Production only after validation.
- Health checks are operational signals, not proof that the system is vulnerability-free.

Report suspected vulnerabilities privately through the repository's supported reporting channel. See [SECURITY.md](SECURITY.md).

## Local checks

The repository includes a committed npm lockfile. CI uses `npm ci` to reproduce the production build and tests on Node.js 24 LTS. The independent security scanner installs dependencies with lifecycle scripts disabled, audits production dependencies, and runs CYVEX scanners.

```bash
npm ci --no-audit --no-fund
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

Run syntax checks on JavaScript files with:

```bash
find . -type f -name '*.js' -not -path './node_modules/*' -not -path './.git/*' -print0 | while IFS= read -r -d '' file; do
  node --check "$file" || exit 1
done
```
