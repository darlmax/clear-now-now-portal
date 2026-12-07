# Open questions before launch

The portal is built so each of these can be entered without a developer (Settings, Rates & FX, environment variables). Until they are, the site shows **[to confirm]** or marks quotes **indicative**. The Launch gate page tracks most of them.

## For the licensed Customs agent

1. **Stage order and wording** for each service, especially: Form M before US pickup, PAAR timing, examination vs debit note, terminal release vs gate-out, and the Clearing-only stages (B/L check, PAAR, duty, arrival, examination, Customs release, terminal release, released at port).
2. **Duty and levy rates** for vehicles (duty %, surcharge, CISS, ETLS, levy, VAT, processing, green tax), each with its source, to tick as verified in Rates & FX.
3. **Customs exchange rate**: where to take it from each week (recent PAAR?), and how long it stays valid.
4. **Free days**: per terminal (PTML, Tin Can, Apapa, Lekki), shipping-line free days, container return days, and the **overtime-cargo period** (we show 30 days as unconfirmed).
5. **Salvage and rebuilt titles, accident-damaged and non-running cars**: which can be cleared, any extra documents, and how valuation changes.
6. **Documents per service** (the checklist): anything missing, anything not needed for Clearing only.
7. Agent company name and licence number to show on the site and agreement.
8. Typical extra charges that are contractual (allowed by the agreement) vs ones that need the client's approval first.

## For the founders

9. **Fees per service**: full ₦400k, ship only, ship plus support, clearing only ₦250k, clearing and delivery ₦300k are placeholders.
10. **Fee split**: 50% at booking and 50% before delivery is the starting setting (her suggestion). Change it in Rates & FX ("Part of our fee billed with payment 1"); a second person approves.
11. **FX policy**: buffer between supplier and customer rate, how long a quote's naira price holds, and what happens after (the draft says US$ lines re-price at the day's customer rate; duty always follows the PAAR).
12. **Refund and cancellation** terms, and how fast savings are paid back.
13. **Insurer**: name, insured value basis, cover, exclusions, claims steps.
14. **Company details**: CAC registration, office address, business phone, email.
15. **Domain**: clearnownow.com / .com.ng / .ng (customers shouldn't see Dataplex at launch).
16. **Who approves what**: at least two people must be able to approve payments and rates. Who is the finance reviewer?
17. **Container cargo**: launch with enquiries only (built), or add a priced flow later?
18. Business lines in her review to decide on later: insurance commission through a licensed partner, warehousing, dealer partnerships, other origin countries (Canada, Europe, China, Dubai).
19. **Photos**: licensed port, vessel and car photos (drop them in `public/images` as hero-port.jpg, hero-vessel.jpg, hero-car.jpg), later your own.
20. **Testimonials**: only real ones after the 5 to 10 pilot files, with permission.

## For advisers

21. **Lawyer**: Terms, Privacy, Refunds, Complaints and the service agreement (all marked draft).
22. **Privacy adviser**: collecting ID and TIN (we never collect BVN), retention period (365 days placeholder), NDPA registration.
23. **Security review** of the live site by someone other than the developer.
24. **Hosting**: the live site needs its own HTTPS domain, database and daily backups (see deploy/PRODUCTION.md); ask the host whether ClamAV is available.

## Not built (P2 in the report)

- Carrier tracking feeds, a supplier portal, automatic bank reconciliation, mobile apps.
- Live freight API (Hapag-Lloyd needs an agreement); staff enter carrier rates with a valid-until date instead.
