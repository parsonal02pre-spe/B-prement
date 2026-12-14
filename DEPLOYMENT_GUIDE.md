# Deployment

## Local
`docker compose up --build`

## Production
- Run PostgreSQL with a managed or HA deployment.
- Apply `database/migrations/*.sql`.
- Store secrets in a secret manager; never set live secrets in frontend variables.
- Deploy the backend behind HTTPS.
- Deploy the Next.js admin on a protected hostname.
- Build Android/iOS mobile binaries and configure the production API URL.
- Add authorized provider credentials only after provider approval.
- Keep admin 2FA, KYC and provider verification operational.
