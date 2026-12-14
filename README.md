# Loop & Little · first development build

Separate from Starlight Booth. This is a local development preview, not a production store. The placeholder photos, listings, inventory counts, shipping prices and quote values are for demonstration only. Test checkout cannot charge money, send email, create orders, or upload photos. Delivery fields stay in the current tab's memory. Cart selections are stored on that browser.

## Run

- Requires Node.js 20.9+ and npm. Run `npm ci`.
- Copy `.env.example` to `.env.local`. Set `SHOP_DEMO_MODE=true` and generate the signing key with `node -p "require('node:crypto').randomBytes(40).toString('hex')"`.
- Optionally set Supabase project URL and **publishable** key. The sample catalog then reads from Supabase; the footer identifies the source. Keep payment secrets and service-role credentials server-only. No secrets are included in this archive.
- `npm run dev`; open the URL shown in the terminal.
- `npm run typecheck`; `npm run build`; `npx playwright install chromium`; `npm test`. Set `REQUIRE_SUPABASE=1` to require the account connection test. `CHROMIUM_PATH` can point at a preinstalled Chromium.

## Database and auth

The migration creates five separate store tables with row-level security. Only published catalog rows are readable without server credentials. Order, line item, quote and payment data are not accessible to browser roles. Sample products are explicitly flagged as demo. Use this migration for a fresh environment; do not reapply it to the connected project if it already exists.

Supabase Auth integration is wired but disabled by default in the preview. Enable with `NEXT_PUBLIC_ENABLE_STORE_AUTH=1` only in an authorized test environment, configure the app's Site URL and allowed `/auth/confirm` redirects, and verify signup and password reset with a test mailbox. Use email confirmation, production SMTP, and rate limiting before opening registration.

## Payment behavior and release gates

- Ready-made: simulate online full payment, including pending and declined states, or simulated COD when eligible. COD remains unpaid until courier collection.
- Custom Clay: sample quote, then simulated deposit and balance. The sample 50% deposit and Metro Manila eligibility are not store policy.
- Simulated payment uses short-lived signed demo state, not a real payment provider, and never changes real order records.
- Before launch: actual catalog and prices, staff authorization and order administration, real courier rates and stock reservation, persistent checkout/orders and private custom uploads, PayMongo test credentials and verified webhooks with idempotent payment updates, real confirmation email, and preview deployment. Do not enable live checkout from this demo endpoint.
