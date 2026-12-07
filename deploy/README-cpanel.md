# Put the Clear Now Now test site on your hosting

This sets up the full portal at **https://dataplex.com.ng/staging**, with its own database, real sign-in, uploads stored on your server, and payments, SMS, WhatsApp and email ready for test keys. It does not touch the old demo at /demo.

It takes about 30 minutes. You only need your hosting panel (DirectAdmin). Do the parts in order.

**Files you need** (from the project's `portal/staging` folder):

- `clear-now-now-staging.zip` (the app)
- `clear-now-now-staging-static-assets.zip` (styling files)

---

## Part 1. Create the database (5 minutes)

1. Log in to your hosting panel.
2. Open **MySQL Management** (under *Account Manager*).
3. Click **Create new Database**.
4. Fill in:
   - **Database name:** `cnn` (the panel adds your username in front, so it becomes `dataplex_cnn`)
   - **Database username:** `cnn` (becomes `dataplex_cnn`)
   - **Password:** click **Generate**, then copy it somewhere safe
5. Click **Create**.
6. On the next screen, note the full **database name**, **username** and **password**. You need all three in Part 4.

You don't need phpMyAdmin. The portal creates its own tables the first time it starts.

## Part 2. Create a mailbox for the portal's emails (optional, 3 minutes)

You can skip this part for now. Without a mailbox, the portal sends email through the server's own mail program (like PHP mail) from `portal@dataplex.com.ng`. That works for testing, but some inboxes may put those emails in spam. A mailbox gives better delivery later.

The portal sends booking updates, payment receipts and password-reset links from this address.

1. In the panel, open **E-Mail Accounts** (under *E-Mail Manager*).
2. Click **Create Account**.
3. **Username:** `portal`. **Password:** click **Generate** and copy it.
4. Click **Create**.
5. Note these down: the address is `portal@dataplex.com.ng`, the mail server is `mail.dataplex.com.ng`, and the port is `465`. If the panel shows a different outgoing (SMTP) server name, use that.

## Part 3. Upload the app (5 minutes)

1. Open **File Manager**.
2. Go to your **home folder**, the one that *contains* `public_html`. Don't open `public_html`.
3. Click **Upload files**, choose `clear-now-now-staging.zip`, and wait until it finishes.
4. Right-click the zip and choose **Extract**, then extract it right there.
5. You now have a folder named `clear-now-now-staging`. Open it and turn on **Show hidden files**. You should see `.next`, `node_modules`, `storage`, `server.js` and `package.json`.

## Part 4. Create the Node.js app (10 minutes)

1. In the panel, open **Setup Node.js App**, then click **Create Application**.
2. Fill in:
   - **Node.js version:** 20 (or anything newer)
   - **Application mode:** Production
   - **Application root:** `clear-now-now-staging`
   - **Application URL:** choose `dataplex.com.ng`, and type `staging` in the box next to it
   - **Application startup file:** `server.js`
3. Under **Environment variables**, click **Add variable** for each line below. The name goes on the left, the value on the right.

   | Name | Value |
   |---|---|
   | `SITE_URL` | `https://dataplex.com.ng/staging` |
   | `DB_HOST` | `localhost` |
   | `DB_NAME` | the full database name from Part 1, e.g. `dataplex_cnn` |
   | `DB_USER` | the full username from Part 1, e.g. `dataplex_cnn` |
   | `DB_PASSWORD` | the database password from Part 1 |
   | `ADMIN_EMAIL` | the email you'll sign in with as staff |
   | `ADMIN_PASSWORD` | a password for that staff login (at least 8 characters) |
   | `CRON_SECRET` | any long made-up text with no spaces, e.g. `cnn-daily-7Hq29xLp` |

   Only if you did Part 2 (the mailbox):

   | Name | Value |
   |---|---|
   | `SMTP_HOST` | `mail.dataplex.com.ng` |
   | `SMTP_PORT` | `465` |
   | `SMTP_USER` | `portal@dataplex.com.ng` |
   | `SMTP_PASSWORD` | the mailbox password from Part 2 |

   Optional, but handy for testing:

   | Name | Value |
   |---|---|
   | `SEED_DEMO_DATA` | `yes` adds a sample client (`ada@example.com` / `demo1234`) with a car at stage 9 |
   | `SUPPORT_WHATSAPP` | the WhatsApp number clients can chat with, e.g. `2348031234567` |
   | `STAFF_EMAIL` | the inbox for staff alerts (new bookings, uploads, messages, payments). Leave it out to send alerts to every staff login. |

4. Click **Create**. Do **not** click "Run NPM Install": everything the app needs is already in the zip.
5. Click **Start App**, or **Restart** if it's already running.

## Part 5. Add the styling files (3 minutes)

The panel made a folder `public_html/staging` in Part 4.

1. In **File Manager**, open `public_html`, then `staging`.
2. Upload `clear-now-now-staging-static-assets.zip` there and **Extract** it in place.
3. You should now have `public_html/staging/_next/static/...`.

## Part 5b. Stop WordPress catching the portal's pages (2 minutes)

The main dataplex.com.ng site runs WordPress, and its rules send any address it doesn't know, such as `/staging/login`, to WordPress's "Page Not Found". This step tells the server to leave the `staging` folder alone.

1. In **File Manager**, open `public_html/staging` and turn on **Show hidden files**.
2. Right-click `.htaccess` and choose **Edit**. It already has lines between `CLOUDLINUX PASSENGER CONFIGURATION BEGIN` and `END`. Don't change those.
3. Go to the very bottom, add these two lines, and **Save**:

   ```
   # Keep WordPress rewrites out of the portal
   RewriteEngine Off
   ```

4. In **Setup Node.js App**, click **Restart** on the app.

## Part 6. Check it works (2 minutes)

1. Open **https://dataplex.com.ng/staging**. You should see the Clear Now Now home page, with an orange bar saying payments are simulated.
2. Click **Sign in** and use your `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
3. Click **Admin**, then **System check**. Each part shows **Working** or **Fallback**:
   - **Database**, **File uploads**, **Email** and **Daily jobs** should say *Working*. Without a mailbox, Email shows "The server's own mail program".
   - **Payments**, **SMS** and **WhatsApp** say *Fallback* until you add their keys (Part 8). The portal still works: payments are simulated and messages are written to the log at the bottom of that page.
4. Under **Send a test message**, send a test email to yourself and check that it arrives.

## Part 7. Turn on the daily reminders (3 minutes)

These send payment reminders, warn at day 20, 25 and 30 of the port clock, and can update the exchange rate each morning.

1. In the panel, open **Cron Jobs** (under *Advanced Features*).
2. Set **Minute** `0`, **Hour** `7`, and `*` for **Day of Month**, **Month** and **Day of Week**.
3. In **Command**, enter (with your own `CRON_SECRET`):
   `curl -s "https://dataplex.com.ng/staging/api/cron?key=cnn-daily-7Hq29xLp"`
4. Click **Create**.

Your server's clock may be on UTC, so 7 here can mean 8 AM in Lagos.

## Part 8. Add provider keys as they arrive

Each time: open **Setup Node.js App**, click the pencil on the app, **Add variable**, **Save**, then **Restart**. Then check **Admin > System check**.

**Paystack (test payments)**

1. Sign up at paystack.com. Test mode works before your business is verified.
2. Open **Settings > API Keys & Webhooks**, make sure you are on **Test** mode, and copy the **Test Secret Key** (it starts with `sk_test_`).
3. Add `PAYSTACK_SECRET_KEY` = that key, then Restart.
4. In the same Paystack page, set **Test Webhook URL** to `https://dataplex.com.ng/staging/api/paystack/webhook` and **Test Callback URL** to `https://dataplex.com.ng/staging/api/paystack/callback`. Click **Save**.
5. To pay a bill on the test site, use Paystack's test card **4084 0840 8408 4081**, CVV **408**, and any future expiry date. No real money moves.

**Termii (SMS)**

1. Sign up at termii.com.
2. On the dashboard, copy your **API key**, and your **base URL** if one is shown.
3. Under **Sender ID**, request `ClearNowNow`. Approval usually takes a day or two.
4. Add `TERMII_API_KEY`, `TERMII_SENDER_ID` = `ClearNowNow`, and `TERMII_BASE_URL` if your dashboard shows one. Restart.

**Termii (WhatsApp)**, once SMS works

1. In Termii, connect a WhatsApp Business number (Manage Device) and copy its **Device ID**.
2. Create a message template with three fields named `name`, `update` and `link`, for example: *"Hello {{name}}, {{update}} See your file: {{link}}"*. Wait for WhatsApp to approve it, then copy its **Template ID**.
3. Add `TERMII_WHATSAPP_DEVICE_ID` and `TERMII_WHATSAPP_TEMPLATE_ID`. Restart.

## What to test

- Get an instant quote without signing in, then create an account and book it.
- Upload documents as the client, and send the team a message.
- As staff: complete stage 2 with a proof file. Send the **stage 3 firm quote**: change a line so the total moves more than 5%, and the client has to accept it. Within 5%, it's confirmed at once.
- Complete stage 3 and bill payment 1. As the client, pay it (Paystack test card) and open the **Receipt**.
- Raise an issue, add an extra bill, mark a bank transfer paid, and record a real cost with its receipt to see **Quote vs actual**.
- Use **Forgot password?** on the sign-in page.
- In **Admin > Users**, make a second account staff.
- In **Admin > Quote rate tables**, try **Use today's market exchange rate**.

## Updating to a new version later

1. **Stop** the app in Setup Node.js App.
2. Upload the new `clear-now-now-staging.zip` to your home folder and **Extract** it over the old one, replacing files. Your uploads in `storage` and your database stay as they are.
3. Extract the new styling zip into `public_html/staging` the same way.
4. **Start** the app.

## If something goes wrong

- **The page shows an error or "Incomplete response":** in Setup Node.js App check Node is 20 or newer, then click Restart. The app folder has a log file (often `stderr.log`) that names the problem.
- **The page has no styling:** redo Part 5.
- **`/staging/login` or `/staging/signup` shows the Dataplex "Page Not Found":** redo Part 5b. If the panel rewrote `.htaccess` after you edited the app, the two lines may be gone.
- **System check says the database has a problem:** check `DB_NAME`, `DB_USER` and `DB_PASSWORD` match Part 1 exactly, including the `dataplex_` part. Then Restart.
- **Emails don't arrive:** check the mailbox password, and look in spam. The message log on the System check page shows the reason for any failure.
