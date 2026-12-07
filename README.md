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

### Added for the pre-launch report (Dec 2026)

| Area | Where | What |
| --- | --- | --- |
| Services | `/`, `/quote?service=…`, `/services` | Five homepage tiles. Full, Ship only, Ship plus support, **Clearing only**, **Clearing and delivery**, each with its own stages, documents, payment schedule and included / not-included list. Quote form changes by service (B/L, freight and insurance paid, arrival for clearing). Container cargo goes to `/cargo` for a manual quote. |
| Quote rules | `src/lib/quote.ts` | Age limit from the date of manufacture; condition and title (salvage, rebuilt, pending) trigger a manual review by the licensed agent; three exchange rates (Customs for duty, customer for US$ lines, supplier for costs); quotes are **indicative** while any rate they use is unverified or expired; rate version stored on each quote. |
| Stages | `src/lib/stages.ts` | Form M before US pickup; examination and debit note separated; configurable gates per stage (payments, documents, review) with authorised override and reason; corrections keep history; delays record who is responsible and the new date. |
| Staff roles | `src/lib/roles.ts`, `/admin/users` | Owner, Finance, Operations, Licensed agent, Support. Checked on the server in every action. Authenticator-app MFA for all staff (`/mfa`). |
| Two-person approval | `/admin/approvals` | Bank transfers, extra bills and debit notes, real costs, supplier payments, refunds, rate and exchange-rate changes. Nobody approves their own request. |
| Audit | `/admin/audit` | Append-only log with old and new values and reasons; CSV export. Money and audit tables can't be deleted. |
| Finance | `/admin/finance` | Funds received, outstanding, client funds held, owed to suppliers, fees earned, direct costs, refunds, estimated and realised margin; filters; transactions and reconciliation CSVs. Final client statement at `/shipments/[id]/statement`. |
| Documents | `src/lib/storage.ts` | Encrypted at rest (AES-256-GCM), links expire, ID and tax documents need a specific permission and every opening is logged, PDFs with scripts refused, optional ClamAV, retention purge. |
| Payments | `src/lib/payments.ts` | Paystack webhook signature required; status, reference, currency and exact amount verified; duplicates ignored; every event logged. |
| Settings | `/admin/settings`, `/admin/launch` | Company and agent details, insurance, service boundaries, port free days, sailings, policies, stage gates, client reviews. Launch gate checklist with four sign-offs. |
| Wording | `/admin/wording` | Everything clients read: homepage text, tiles, service cards and photos; service names, stage titles, proof, notes and typical days; payment names; document checklist; quote page text and small print; About, Terms and Privacy; every SMS, WhatsApp and email message. Blank = original wording. Audited. |
| Analytics | `/admin/analytics` | Owner's business dashboard: quotes, bookings and conversion, fee and margin by month and service, quote-to-completion funnel, open files by step, time per stage against typical days, port-charge and delay risk, top clients and account types, staff workload. CSV export. |
| Roles | `/admin/roles` | Owner sets what each role can open and do, module by module (view, create/edit, approve, export, manage), and can add roles. Owner always keeps everything; checked on the server for every page and action. |
| Legal and trust | `/about`, `/terms`, `/privacy`, `/refunds`, `/complaints` | Drafts built from the settings, flagged for lawyer review. Versioned service agreement accepted at booking, with a stored snapshot. |
| Operations | `/api/health`, `scripts/backup.sh`, `deploy/PRODUCTION.md` | Health check for uptime monitors, error alerts by email, security headers, daily backups and restore test, incident steps. |

Checks: `npm run check:quote` (quote engine) and `npm run test:acceptance` (the report's cases: missing document, unpaid bill, debit note, extra bill, partial payment, duplicate webhook, refund, other client's file, expired link, delay).

Open questions for the founders, the licensed agent and advisers: [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md).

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

Daily jobs (payment reminders, port-charge warnings before free days end, missing-document reminders, optional supplier-rate proposal, retention purge, clean-up) run from a cron job calling `/api/cron?key=<CRON_SECRET>`.

## Going live

Follow [deploy/PRODUCTION.md](deploy/PRODUCTION.md) and the **Launch gate** page in the staff area.

## Code map

- `src/lib/quote.ts`: quote engine (pure, no I/O)
- `src/lib/stages.ts`: stages per service, payment stages, document checklist, default gates
- `src/lib/roles.ts`, `approvals.ts`, `audit.ts`: permissions, maker-checker, audit log
- `src/lib/workflow.ts`, `finance.ts`: gates, what's next, port clock, ledger
- `src/lib/settings.ts`: business content edited in Settings (placeholders marked [to confirm])
- `src/lib/content-defaults.ts`, `src/lib/content.ts`, `src/lib/wording.ts`: original wording and the layer that applies what staff save in Wording
- `src/lib/crypto.ts`, `totp.ts`: file encryption, signed links, authenticator codes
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
