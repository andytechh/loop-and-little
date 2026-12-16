# Loop & Little � first development build

Separate from Starlight Booth. This is a local development preview, not a production store. The placeholder photos, listings, inventory counts, shipping prices and quote values are for demonstration only. Test checkout cannot charge money, send email, create real orders, or submit live orders. Delivery fields stay in the current tab's memory. The development server persists test order amount and status without saving names, addresses, email, phone numbers, or card information. Cart selections are stored on that browser.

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

## Supabase Custom Clay test

The loopback preview uses its original local inbox unless an ignored `.loop-test/clay-bridge-token` has been provisioned for the test project. With that credential, it uses the isolated `store_test_clay_quotes` table and private `loop-test-clay-references` bucket. Staff still use the local preview password. The shopper can check their own test quote in the original tab after staff marks it quoted. The receipt token is hashed at rest and never authorizes photo access. This flow sends no email and does not use real payments or production shopper/staff accounts. Use synthetic descriptions and photos only. The narrow Edge Function uses a SHA-256 verifier of a 256-bit token and its server-only service credential. Deploy its source only after replacing the verifier placeholder with the corresponding digest; never commit or share the underlying token. The test is opt-in: PowerShell `$env:REQUIRE_CLAY='1'; npm test -- tests/clay-handoff.spec.ts`.

### Test customer quote email

The local launcher creates a separate password for `clay-preview@example.test` in ignored `.loop-test/customer-preview-password`. Sign in at `/preview-customer`, submit a Custom Clay request in the same browser, then mark that request Quoted as staff with a price and lead time. Open the test inbox again (or click Refresh inbox) to see the captured message. Only requests submitted while signed in are linked to this mailbox. A guest quote does not send a test email; resaving the same terms does not duplicate it. This is a local mailbox simulation, not SMTP or delivery to a real address. Test staff and test customer sessions are separate.

Customers can be searched, added with a `.test` email, suspended and reactivated as sample records. This directory does not create, suspend, or grant privileges to Supabase Auth accounts. The preview reads the sample catalog from Supabase but never writes to it. For a hosted admin, use verified Supabase staff sessions and separate role checks, a public catalog bucket and a private reference bucket, and server-only customer account operations. The local preview must not be deployed.

## Customer accounts and quote history

The account preview is separate from the demo customer mailbox and test checkout. Start it with `node scripts/customer-preview.mjs` and open `http://localhost:3003/#sign-in`. It uses the project's Supabase Auth and the `customer_quote_history` migration. Sign in with a verified account to request a text-only Custom Clay quote and see its status, price, deposit, and lead time when available. Only the owner can read their quotes; test or guest requests aren’t imported.

For public sign-up and password recovery, set up Supabase Auth email delivery and allowlist the shop's exact `/auth/confirm` redirect URL before enabling accounts publicly. The demo admin does not manage these account quotes; use the staff dashboard below. This feature does not send quote emails, transfer money, or turn on checkout.

To test with synthetic accounts and temporary PostgreSQL instead of the project:

```
npm install --prefix .loop-test/account-fixture --no-save --ignore-scripts @electric-sql/pglite@0.6.3
npx playwright test --config playwright.account.config.ts
```


### Staff quotes

Open `http://localhost:3003/staff/quotes` with the account preview running. A verified user needs a row in `public.store_quote_staff`. Grant access only to a confirmed store operator; ordinary shopper signup never creates this row. Removing the row immediately takes away staff permissions without waiting for a new login. Staff can publish and revise quote price, optional deposit, and lead time. Customers see the saved terms in their account, but no email or payment is triggered. The demo admin and test inbox remain separate.


### Phone-friendly confirmation page

The standalone site is in `verification-site/`. Preview it with `node scripts/verification-preview.mjs` on port 3004. It does not take passwords and requires an explicit confirmation tap. The one-time token arrives in the URL fragment, is removed from the address bar, and is submitted only to the project's Supabase Auth endpoint. The returned session is not stored on this site. The user can then sign in on the device where they started.

The standalone verification page is published at https://loop-little-verify.vercel.app/. To connect signup emails, update the **Confirm signup** template in Supabase Authentication → Email Templates. Link directly to the page using the token hash in the fragment. Keep password recovery, change-email, magic-link and invite templates separate:

```html
<a href="https://loop-little-verify.vercel.app/#token_hash={{ .TokenHash }}">Confirm your Loop &amp; Little email</a>
```

Test with a fresh authorized signup. Existing confirmation emails retain their old destination. Do not test by copying a real confirmation link into chat or terminal output.
