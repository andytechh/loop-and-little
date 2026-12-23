# Loop & Little

Loop & Little is a storefront prototype for trying a shopping journey from product selection to checkout. It lets a shopper review a cart and explore delivery estimates, and gives staff a separate preview of order management.

## Try the shopping flow

1. Add a sample product to the cart. Refresh the page in the same browser to see the saved selection.
2. Review the cart and enter sample delivery details to see the estimated shipping cost.
3. Complete a test checkout. Compare the test order status with the local staff preview described below.

## Demo limits

This is a local development preview, not a production store. The placeholder photos, listings, inventory counts, shipping prices and quote values are for demonstration only. Test checkout cannot charge money, send email, create real orders, or submit live orders. Delivery fields stay in the current tab's memory. The development server persists test order amount and status without saving names, addresses, email, phone numbers, or card information. Cart selections are stored on that browser.

## Run

- Requires Node.js 22.13+ and npm. Run `npm ci`.
- Copy `.env.example` to `.env.local`. Set `SHOP_DEMO_MODE=true` and generate the signing key with `node -p "require('node:crypto').randomBytes(40).toString('hex')"`.
- Optionally set Supabase project URL and **publishable** key. The sample catalog then reads from Supabase; the footer identifies the source. Keep payment secrets and service-role credentials server-only. No secrets are included in this archive.
- `npm run dev`; open the URL shown in the terminal.
- For tests on a fresh install: run `npm ci`, `npm run test:setup`, then `npm test`. The runner starts its own development server and requires neither a build nor a local environment file. The Supabase check is skipped unless `REQUIRE_SUPABASE=1` is set with valid project configuration. Use `npm run test:api` to skip browser checks or set `PLAYWRIGHT_PORT` if 3210 is occupied.

## Database and auth

The migration creates five separate store tables with row-level security. Only published catalog rows are readable without server credentials. Order, line item, quote and payment data are not accessible to browser roles. Sample products are explicitly flagged as demo. Use this migration for a fresh environment; do not reapply it to the connected project if it already exists.

Supabase Auth integration is wired but disabled by default in the preview. Enable with `NEXT_PUBLIC_ENABLE_STORE_AUTH=1` only in an authorized test environment, configure the app's Site URL and allowed `/auth/confirm` redirects, and verify signup and password reset with a test mailbox. Use email confirmation, production SMTP, and rate limiting before opening registration.

## Payment behavior and release gates

- Ready-made: simulate online full payment, including pending and declined states, or simulated COD when eligible. COD remains unpaid until courier collection.
- Custom Clay: sample quote, then simulated deposit and balance. The sample 50% deposit and Metro Manila eligibility are not store policy.
- Simulated payment uses a short-lived signed lookup token. Duplicate submissions cannot advance both a deposit and a balance. Refreshing the browser tab restores its active test order.
- Local demo orders use a SQLite file under `.loop-test/`, deliberately excluded from Git. For a hosted protected preview, provision the Supabase test-only table and set `SHOP_TEST_ORDER_BACKEND=supabase` with a **server-only** `SUPABASE_SECRET_KEY`. Unconfigured hosted storage fails closed.
- Before launch: actual catalog and prices, staff authorization and order administration, real courier rates and stock reservation, persistent checkout/orders and private custom uploads, PayMongo test credentials and verified webhooks with idempotent payment updates, real confirmation email, and preview deployment. Do not enable live checkout from this demo endpoint.

## Local staff preview

Run `npm run admin:preview` and open http://127.0.0.1:3002/admin on the same computer. The preview generates a random local password in the ignored `.loop-test/admin-password` file. Use `Get-Content .loop-test\admin-password` in your own PowerShell terminal to see it. Do not paste it into chat or commit it. The launcher does not enable real account registration, payments, or a publicly hosted admin.

Orders, fulfillment, draft quotes, listing changes, and the sample customer directory stay on this computer in `.loop-test/orders.sqlite`. The admin supports creating and hiding listings, editing price and inventory, and replacing or removing a product photo. Published product photos appear in Shop, Search and Cart. Custom Clay reference photos are visible only to signed-in preview staff; quotes do not notify buyers. Image uploads accept a single JPEG, PNG, or WebP up to 4 MB and 16 megapixels. The server decodes and re-encodes images as WebP without metadata. Do not use personal photos or real contact details in the demo.

Customers can be searched, added with a `.test` email, suspended and reactivated as sample records. This directory does not create, suspend, or grant privileges to Supabase Auth accounts. The preview reads the sample catalog from Supabase but never writes to it. For a hosted admin, use verified Supabase staff sessions and separate role checks, a public catalog bucket and a private reference bucket, and server-only customer account operations. The local preview must not be deployed.
