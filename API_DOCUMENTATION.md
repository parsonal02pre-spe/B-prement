# BARKPAY API

Base: `/api/v1`

Authentication: Bearer JWT from `/auth/login`.

Key routes:
- `POST /auth/register`
- `POST /auth/send-otp`
- `POST /auth/verify-otp`
- `POST /auth/login`
- `POST /auth/forgot-password`
- `GET /customer/balance`
- `POST /customer/payment-quote`
- `POST /customer/payment-request`
- `GET /customer/history`
- `GET /admin/dashboard`
- `GET /admin/transactions`
- `POST /admin/transactions/:id/approve`
- `POST /admin/transactions/:id/reject`

Payment requests are integer-minor-unit amounts. Send `Idempotency-Key` to prevent duplicate submissions. Every outgoing payment starts `PENDING`; only an authorized admin action can move it to `Processing`. Verified provider settlement is required for `Successful`.
