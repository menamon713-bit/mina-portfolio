# Telegram project monitor

The Telegram webhook is a read-only monitoring interface. It does not perform deployments, modify repository files, or write to the database.

## Production environment

In Vercel, configure these variables for the **Production** environment:

- `TELEGRAM_BOT_TOKEN`: token issued by BotFather.
- `TELEGRAM_CHAT_IDS`: comma-separated numeric private chat/user IDs allowed to use the monitor.
- `TELEGRAM_WEBHOOK_SECRET`: random value of 32–256 characters using only letters, digits, underscores, and hyphens.
- `SITE_BASE_URL`: optional HTTPS origin; defaults to `https://mina-portfolio-pied.vercel.app`.

The monitor's database check uses the Production `DATABASE_URL`. It reports the connected PostgreSQL role and expects `mash_app_runtime`. It does not use owner credentials or the admin RLS token.

Do not place tokens, secrets, or database URLs in source control, chat messages, screenshots, or public URLs.

## Register the Production webhook

After the Production deployment containing this route is ready, register the exact Production URL with Telegram using Bot API `setWebhook`:

`https://mina-portfolio-pied.vercel.app/api/health?telegram=webhook`

Set Telegram's `secret_token` to the exact value of `TELEGRAM_WEBHOOK_SECRET`. Perform the registration from a private terminal session or trusted secret manager; never paste the token or secret into a public issue or chat.

Telegram sends the secret in the `X-Telegram-Bot-Api-Secret-Token` header. The endpoint rejects requests without a matching secret.

## Commands

- `/start`, `/help`
- `/status` — combined website, database, content-count, and Telegram configuration overview.
- `/health` — technical website API and database checks.
- `/site` — website API availability plus visible project and published-page counts.
- `/database` — database connection, runtime role, and content counts.
- `/security` — validates Telegram configuration formats without displaying secret values.

Only private messages from IDs in `TELEGRAM_CHAT_IDS` are processed. Updates are deduplicated through the existing Redis-compatible rate-limit store. If Telegram message delivery fails after an update is claimed, the claim is released and the webhook returns HTTP 503 so Telegram can retry. No raw IP addresses, credentials, or session tokens are sent to Telegram.

## Current limitations

This version checks the website health endpoint, database connectivity/runtime role, visible project and published-page counts, and the format of Telegram security settings. Format checks do not prove that a bot token is currently accepted by Telegram or that a message can be delivered. It does not yet retrieve Vercel deployment history, GitHub activity, or detailed audit events. It is a read-only status bot, not a complete project observability platform.

A successful HTTP response or health check does not prove that the application is free of vulnerabilities.
