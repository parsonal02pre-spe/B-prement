# BARKPAY 4.0

Connected sandbox digital payment and remittance platform.

## Run locally

1. Copy `.env.example` to `.env`.
2. Start infrastructure: `docker compose up -d postgres redis`.
3. Install dependencies: `npm install`.
4. Start API: `npm run dev:backend`.
5. Start admin: `npm run dev:admin`.
6. Open `http://localhost:3000`.

## Demo accounts
- Admin: `8801700000000` / `Admin@123`
- Customer: `8801800000001` / `Customer@123`

## Mobile
The Flutter source is in `apps/mobile`. Run:
`cd apps/mobile && flutter pub get && flutter run`
For an Android device connected to the local API, set `--dart-define=API_BASE_URL=http://YOUR_HOST_IP:4000`.

## Android APK
`cd apps/mobile && flutter build apk --release`

## iOS
On macOS: `cd apps/mobile && flutter build ios --release`

All payment providers are clearly sandboxed. No live payment connection or Successful status is fabricated.
