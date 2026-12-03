# Clear Now Now portal

Online portal for shipping cars from the US to Nigeria, clearing them through Customs, and delivering them to the client's door. Built from *Clear Now Now Business Blueprint v1.1*.

**Stack:** Next.js 16 (App Router) + Tailwind CSS 4 · Supabase (Postgres, auth, storage, realtime) · Paystack · Termii (SMS/WhatsApp) · Resend (email) · Vercel.

## What's in v1

| Area | Pages | Notes |
| --- | --- | --- |
| Instant quote | `/quote`, `/quote/[ref]` | No account needed. VIN lookup (NHTSA), eligibility gate (left-hand drive, 12-year limit, clean title), one naira total with a likely range, line-by-line with the bill each line falls in, disclaimers. Save and share by reference number. |
| Accounts | `/signup`, `/login` | Name as on ID (the client is the importer), phone for SMS/WhatsApp. |
| Booking | `/book/[ref]` | Confirms importer name and VIN, opens the file at stage 1 with the quote attached. |
| Tracker | `/dashboard`, `/shipments/[id]` | 14 stages (10 for ship-only), proof link on every completed stage, updates and issue flags, four staged payments with Paystack, quote-vs-actual panel from stage 3, 30-day port clock, document checklist uploads, message thread, live refresh. |
| Staff | `/admin`, `/admin/shipments/[id]` | Filter by issue / payment due / in port. Complete the next stage (proof upload required), bill payments 1 to 4 pre-filled from the quote, extra bills (debit notes), mark bank transfers paid, record real costs with receipts, post updates or raise issues. Client gets SMS + email each time. |
| Rate tables | `/admin/rates` | Exchange rate, duty formula rates, fees, ocean freight lanes, US towing zones, delivery zones, Customs reference values. |

The quote engine (`src/lib/quote.ts`) reproduces the blueprint's worked example (2018 Corolla, Dallas to Lekki: duty ₦4,069,256, total ≈ ₦8.05m, likely ₦7.7m to ₦8.6m). Run `npm run check:quote` to verify.

**All starting rates are placeholders** from the blueprint. Replace them in `/admin/rates` with written rate cards, and have the licensed agent confirm anything marked VERIFY before quoting a real client.

## Run it locally (demo mode)

```bash
npm install
npm run dev        # http://localhost:3000
```

With no keys in `.env.local`, the portal runs in **demo mode**: data lives in `.data/db.json`, uploads in `.data/uploads`, payments are marked paid instantly, and SMS/email are printed to the console. Delete `.data/` to reset.

Demo logins:
- Client: `ada@example.com` / `demo1234` (a 2018 Corolla at stage 9, payment 3 due)
- Staff: `admin@clearnownow.test` / `admin1234`

## Go live

1. **Supabase** (supabase.com): create a project. In the SQL editor run `supabase/migrations/20261203000000_init.sql`, then `supabase/seed.sql`. Copy the URL, anon key and service-role key.
2. **Paystack** (paystack.com): create a business account, copy the secret key. Set the webhook URL to `https://<your-domain>/api/paystack/webhook`.
3. **Termii** (termii.com): API key and an approved sender ID for SMS (WhatsApp needs a separate approved number).
4. **Resend** (resend.com): API key and a verified sending domain.
5. **Vercel** (vercel.com): import the GitHub repo, add the variables from `.env.example`, deploy.
6. Make your staff account an admin: sign up on the live site, then in Supabase run
   `update profiles set role = 'admin' where email = 'you@example.com';`

## Code map

- `src/lib/quote.ts`: quote engine (pure, no I/O)
- `src/lib/stages.ts`: the 14 stages, payment stages, document checklist
- `src/lib/db.ts`: data layer, Supabase in production, JSON file in demo mode
- `src/lib/auth.ts`: Supabase Auth, or signed cookie in demo mode
- `src/lib/notify.ts`, `paystack.ts`, `storage.ts`: integrations
- `src/app/actions/*`: server actions (every one checks the user's rights)
- `supabase/migrations`: schema, row-level security, realtime, storage bucket

## Not in v1 yet

- Stage 3 re-pricing flow (client re-accepts if the total moves more than 5%)
- WhatsApp template messages (SMS is wired; WhatsApp needs Termii approval)
- Live freight rates (Hapag-Lloyd API) and a daily Customs exchange-rate feed
- Delivery outside Lagos and Ogun, and other cargo types
