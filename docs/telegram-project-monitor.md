# Telegram project monitor

The Telegram webhook is a read-only monitoring interface. It does not perform deployments, modify files, or write to the database.

## Vercel environment variables

Add these to the **Preview** environment first:

- \`TELEGRAM_BOT_TOKEN\`: the bot token from BotFather.
- \`TELEGRAM_CHAT_IDS\`: the numeric Telegram private chat/user ID allowlisted to receive commands.
- \`TELEGRAM_WEBHOOK_SECRET\`: a random value of 32–256 characters using only letters, digits, underscores, and hyphens.
- \`SITE_BASE_URL\`: optional; defaults to \`https://mina-portfolio-pied.vercel.app\`.

The database check uses \`DATABASE_URL\` and reports the database role returned by PostgreSQL. It expects \`mash_app_runtime\`; it does not use the admin RLS token or owner credentials.

## Register the webhook

After the Preview deployment is ready, register its URL with Telegram using Bot API \`setWebhook\`. Supply the deployment's exact HTTPS URL ending in \`/api/telegram/webhook\`, and set Telegram's \`secret_token\` to the exact value of \`TELEGRAM_WEBHOOK_SECRET\`.

Do not put the bot token or webhook secret in source control, chat messages, screenshots, or public URLs. Use a private terminal session or a trusted secret manager for the Bot API request. Telegram sends the secret in the \`X-Telegram-Bot-Api-Secret-Token\` header.

## Commands

- \`/start\`, \`/help\`
- \`/status\`, \`/health\`
- \`/site\`
- \`/database\`
- \`/security\`

Only private messages from IDs in \`TELEGRAM_CHAT_IDS\` are processed. Updates are deduplicated through the existing Redis-compatible rate-limit store. No raw IP addresses, credentials, or session tokens are sent to Telegram.

## Limitations

This first version does not yet query Vercel deployment history or GitHub Actions. Those require separately scoped read-only API credentials and will be added after the webhook and health checks are verified on Preview.
