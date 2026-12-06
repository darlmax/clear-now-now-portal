# Clear Now Now portal

Online portal for shipping cars from the US to Nigeria, clearing them through Customs, and delivering them to the client's door. Built from *Clear Now Now Business Blueprint v1.1*.

**Stack:** Next.js 16 (App Router) + Tailwind CSS 4 · MySQL / MariaDB (your hosting's database) · own email-and-password sign-in · uploads on the server's disk · Paystack · Termii (SMS and WhatsApp) · email through your hosting mailbox (SMTP) or Resend. Runs on cPanel / DirectAdmin "Setup Node.js App" (Passenger) or any Node 20+ host.

## What's in v1

| Area | Pages | Notes |
| --- | --- | --- |
| Instant quote | `/quote`, `/quote/[ref]` | No account needed. VIN lookup (NHTSA), eligibility gate (left-hand drive, 12-year limit, clean title), one naira total with a likely range, line-by-line with the bill each line falls in, disclaimers. Save and share by reference number. |
| Sign-up | `/signup`, `/login` | Name as on ID (the client is the importer), phone for SMS/WhatsApp. |
| Booking | `/book/[ref]` | Confirms importer name and VIN, opens the file at stage 1 with the quote attached. |
| Tracker | `/dashboard`, `/shipments/[id]` | 14 stages (10 for ship-only), proof link on every completed stage, updates and issue flags, stage 3 firm quote (client re-accepts if the total moves more than 5%), four staged payments with Paystack and printable receipts, quote-vs-actual panel from stage 3, 30-day port clock, document checklist uploads, message thread, live refresh. |
| Staff | `/admin`, `/admin/shipments/[id]` | Filter by issue / payment due / in port. Complete the next stage (proof upload required), bill payments 1 to 4 pre-filled from the quote, extra bills (debit notes), mark bank transfers paid, record real costs with receipts, post updates or raise issues. Client gets SMS + email each time. |
| Accounts and system | `/account`, `/forgot`, `/admin/users`, `/admin/system` | Edit details, change or reset password, make staff, see what is connected, send test SMS/WhatsApp/email, message log. |
| Rate tables | `/admin/rates` | Exchange rate, duty formula rates, fees, ocean freight lanes, US towing zones, delivery zones, Customs reference values. |

The quote engine (`src/lib/quote.ts`) reproduces the blueprint's worked example (2018 Corolla, Dallas to Lekki: duty ₦4,069,256, total ≈ ₦8.05m, likely ₦7.7m to ₦8.6m). Run `npm run check:quote` to verify.

**All starting rates are placeholders** from the blueprint. Replace them in `/admin/rates` with written rate cards, and have the licensed agent confirm anything marked VERIFY before quoting a real client.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

With no `DB_NAME`, the portal keeps its data in `storage/data.json` and adds the sample data (sign in as `ada@example.com` / `demo1234`, staff `admin@clearnownow.test` / `admin1234`). Delete `storage/` to reset.

To use MySQL locally, create an empty database and set `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` (see `.env.example`). On first start the portal creates its tables, fills the rate tables and creates the staff account. `npm run db:schema` writes the same SQL to `deploy/schema.sql` for phpMyAdmin.

Every provider falls back safely when its key is missing: payments are marked paid at once ("simulated"), and SMS, WhatsApp and email are written to the message log on **Admin > System check**.

## Deploy to cPanel / DirectAdmin

```bash
npm run db:schema
scripts/package-cpanel.sh /staging https://dataplex.com.ng/staging clear-now-now-staging
```

This writes two zips to `deploy/build/`: the app (standalone server, `server.js`) and the styling files for `public_html/<folder>/_next/static`. The sub-folder and address are fixed at build time, so rebuild for a different address. Click-by-click setup: [deploy/README-cpanel.md](deploy/README-cpanel.md).

Daily jobs (payment reminders, port-clock warnings at day 20/25/30, optional exchange-rate update, clean-up) run from a cron job calling `/api/cron?key=<CRON_SECRET>`.

## Going live

Swap the Paystack test key for the live key and set the live webhook URL, rebuild for the live address, and replace every placeholder rate in `/admin/rates`.

## Code map

- `src/lib/quote.ts`: quote engine (pure, no I/O)
- `src/lib/stages.ts`: the 14 stages, payment stages, document checklist
- `src/lib/db.ts`: data layer (MySQL, or a JSON file when no database is set) and first-start setup
- `src/lib/schema.ts`: MySQL tables
- `src/lib/auth.ts`: sign-in with scrypt password hashes and database sessions, password reset
- `src/lib/notify.ts`, `paystack.ts`, `payments.ts`, `storage.ts`, `fx.ts`: integrations
- `src/app/api/cron`: daily jobs
- `src/app/actions/*`: server actions (every one checks the user's rights)

## Still to do

- Live freight rates: Hapag-Lloyd's API needs a business agreement; until then staff enter carrier rates with a valid-until date, and quotes hold only until that date.
- Nigeria Customs publishes no exchange-rate feed. The portal can pull the daily market rate as a close reference; staff should check it against a recent PAAR.
- Delivery outside Lagos and Ogun, and other cargo types
