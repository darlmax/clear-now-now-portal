# Going live: production setup, backups, monitoring and incidents

This is the checklist for moving from the test site to the real one that takes client money. The portal's own **Staff > Launch gate** page checks most of it automatically; this file covers the parts a computer can't check.

## 1. A separate live site

- Own domain (for example clearnownow.com.ng), not a sub-folder of dataplex.com.ng. Clients should not see Dataplex in the address bar.
- HTTPS certificate (Let's Encrypt in the hosting panel). `SITE_URL` must start with `https://`.
- A new database and a new app folder. Never point the live site at the staging database.
- Environment variables, as on staging plus:
  - `APP_ENV=production` (turns off sample data and simulated payments, forces staff MFA)
  - a **new** `FILE_ENCRYPTION_KEY`, stored in the password manager of both founders
  - Paystack **live** secret key, and the webhook URL `https://<domain>/api/paystack/webhook` set in the Paystack dashboard
  - `ALERT_EMAIL` for error alerts, `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `SUPPORT_WHATSAPP`
  - `AGREEMENT_VERSION` set to the lawyer-approved version, e.g. `2027-01-v1`
- Leave `SEED_DEMO_DATA` out.

## 2. People and access

- One login per person. No shared accounts. Roles: Owner, Finance, Operations, Licensed agent, Support (see Staff > Staff & users for what each can do).
- At least **two** people who can approve payments and rates, because nobody can approve their own request.
- Every staff member sets up an authenticator app at first sign-in. If someone loses their phone, an owner resets it in Staff & users.
- When someone leaves: Staff & users > Manage > **Switch access off**. Their history stays.
- Hosting panel, database, Paystack, Termii and domain logins: each founder has their own where the provider allows it, with two-step sign-in on.

## 3. Backups (daily) and restore test (before launch, then quarterly)

1. Copy `scripts/backup.sh` to the server (it is inside the app folder).
2. Create `~/.cnn-backup.env` (outside public_html) with `DB_NAME=...`, `DB_USER=...`, `DB_PASSWORD=...`, and run `chmod 600 ~/.cnn-backup.env`.
3. Add a daily cron job in the hosting panel, e.g. 02:00:
   `/bin/sh /home/<user>/<app folder>/scripts/backup.sh >> /home/<user>/backups/backup.log 2>&1`
4. Weekly: download the newest `db-…` and `files-…` from `~/backups/clear-now-now` to a second place (Google Drive or similar).
5. **Restore test:** create a scratch database and folder, run `scripts/restore.sh` into them with the same `FILE_ENCRYPTION_KEY`, start a copy of the app, open `/api/health`, sign in and open a document. Write the date in the launch notes. Repeat every quarter.

## 4. Monitoring

- **Uptime:** add `https://<domain>/api/health` to a free monitor (UptimeRobot, Better Stack). It returns 200 when the database, storage and encryption key work, and 503 otherwise.
- **Errors:** any server error emails `ALERT_EMAIL` (at most one email per error type per hour). Failed daily jobs do the same.
- **Daily job:** the cron job that calls `/api/cron?key=…` must run every day. It sends payment reminders, port-charge warnings and missing-document reminders, and deletes ID and tax documents after the retention period.
- **Weekly:** Finance reviews the reconciliation CSV against the bank statement and Paystack settlements.

## 5. If something goes wrong (incident steps)

1. **Contain:** if a staff account may be compromised, switch it off in Staff & users (this ends all its sessions). If Paystack keys may be exposed, roll them in the Paystack dashboard and update the app's variables.
2. **Assess:** check the Audit log (filter by person and date) and the System check message log. Export the audit CSV and keep it.
3. **Fix and restore:** if data is damaged, restore the latest good backup into a scratch database first, compare, then restore.
4. **Tell people:** if client personal data was exposed, the Nigeria Data Protection Act requires notifying the NDPC within 72 hours and telling affected clients. Get the privacy adviser involved at once.
5. **Write it up:** what happened, when, who was affected, what changed so it doesn't happen again.

## 6. Handover checklist (the parts Launch gate can't see)

- [ ] Lawyer has reviewed Terms, Privacy, Refunds, Complaints and the service agreement; `AGREEMENT_VERSION` updated
- [ ] Licensed agent confirmed stage order and wording, duty rates, free days, overtime period, examination process
- [ ] Insurer's policy schedule entered in Settings > Insurance
- [ ] Backup restore test done (date: ____ )
- [ ] Uptime monitor and error alerts received at least once (test by stopping the app briefly)
- [ ] Security review of the live site by someone other than the developer
- [ ] 5 to 10 real pilot files completed end to end, with reconciliation checked against the bank
- [ ] Founder, agent, finance and developer sign-offs recorded on the Launch gate page
