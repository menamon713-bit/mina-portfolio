# Security Policy

## Reporting a vulnerability

Do not publish exploit details, credentials, session cookies, database URLs, API tokens, or personal data in public issues.

Report suspected vulnerabilities privately through GitHub's private vulnerability reporting feature when it is enabled for this repository. Include the affected path, impact, and a safe reproduction summary. Do not test against systems or data you do not own or have explicit permission to assess.

## Incident handling

1. Preserve relevant Vercel, GitHub, Neon, and Redis logs.
2. Revoke exposed sessions and rotate affected credentials through the provider dashboards.
3. Verify the production deployment and database role before restoring service.
4. Record the incident timeline and remediation in a private channel.
