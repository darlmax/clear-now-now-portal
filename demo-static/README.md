# Clear Now Now portal: demo for dataplex.com.ng/demo

There are two zips. Use **one** of them (both use the same /demo address).

| | Node.js version (recommended) | Browser-only version (backup) |
|---|---|---|
| File | `clear-now-now-demo-node.zip` | `clear-now-now-demo-static.zip` |
| Needs | "Setup Node.js App" in your panel, Node 20 or 22 | Nothing, just File Manager |
| Data | Shared: staff on a laptop and a client on a phone see the same files | Each browser keeps its own data |
| Payments, SMS, email | Simulated | Simulated, with a demo checkout page and SMS/email pop-ups |

Every flow works in both: instant quote, VIN lookup, sign-up and sign-in, booking, document uploads, messages, the 14-stage tracker with proof, the four payments, quote vs actual, and the staff admin (complete stages, raise issues, extra bills, mark transfers paid, record real costs, edit rate tables).

**Demo logins**
- Client: `ada@example.com` / `demo1234` (a 2018 Corolla at stage 9, payment 3 due)
- Staff: `admin@clearnownow.test` / `admin1234`
- Anyone can also create a new account and book their own quote.

All prices use the blueprint's placeholder rates.

---

## Option A: Node.js version (shared data)

1. **Upload.** Open File Manager, go to your home folder (the level *above* `public_html`), upload `clear-now-now-demo-node.zip` and extract it. You get a folder `clear-now-now-demo` containing `server.js`, `.next` and `node_modules`. (Turn on "show hidden files" to see `.next`.)
2. **Create the app.** Open **Setup Node.js App** → **Create application** and fill in:
   - Node.js version: **20** or **22** (anything 20.9 or newer)
   - Application mode: **Production**
   - Application root: `clear-now-now-demo`
   - Application URL: `dataplex.com.ng` / `demo`
   - Application startup file: `server.js`
   - Environment variables: none needed
3. Click **Create**, then **Start** (or Restart).
4. Open **https://dataplex.com.ng/demo**.

Do **not** click "Run NPM Install". Everything the app needs is already in the zip.

**To reset the demo data:** stop the app, delete the folder `clear-now-now-demo/.data`, start the app again.

**If the page shows an error:** open Setup Node.js App, check the Node version is 20 or newer, and click Restart. The log file named in that screen (often `stderr.log` in the app folder) shows the reason. If it still will not run, use Option B; it needs nothing from the server.

## Option B: Browser-only version (2 minutes)

1. In File Manager open `public_html`, create a folder named `demo`, and open it.
2. Upload `clear-now-now-demo-static.zip` there and extract it. `demo` should now hold `index.html`, `assets`, `icon.svg` and `.htaccess`.
3. Open **https://dataplex.com.ng/demo/**.

Data is saved in each visitor's browser, so a client on a phone will not see changes made by staff on a laptop. Use **Reset demo** in the yellow bar to start over.

If you switch from A to B later, first delete the Node.js app in Setup Node.js App, so `/demo` is free.

## What is simulated

- **Payments:** no money moves. Bills are marked paid straight away (Node) or after a demo checkout screen (browser-only). The live portal uses Paystack.
- **SMS and email:** not sent. The browser-only version shows each message as a pop-up. The live portal uses Termii and Resend.
- **VIN lookup** is real, using the free US NHTSA service.

Going live later needs Supabase, Paystack, Termii, Resend and hosting, as in the main README in the code.

---

## Building the zips (for developers)

**Browser-only:** `cd demo-static && npm install && npm run build`. The app reuses `../src` as-is; `vite.config.ts` swaps only the server pieces (data, sign-in, uploads, notifications, payments) for browser versions in `src/shims`. Output in `dist/`.

**Node.js:** from the repo root, `STANDALONE=1 NEXT_PUBLIC_BASE_PATH=/demo NEXT_PUBLIC_SITE_URL=https://dataplex.com.ng/demo npx next build`, then copy `.next/standalone` and put `.next/static` inside it at `.next/static`.
