# Security

- Argon2id is recommended for production password migration; the sandbox uses bcrypt with 12 rounds.
- JWTs are short-lived and must be paired with secure refresh-token storage in production.
- Financial amounts use integer minor units and must remain server-validated.
- Admin endpoints require the `ADMIN` role.
- OTP codes are cryptographically random and expire in five minutes.
- Live provider secrets and webhook secrets must be server-side only.
- Webhooks require signature verification and replay protection before any status update.
