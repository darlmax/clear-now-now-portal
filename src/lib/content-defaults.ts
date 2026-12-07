/**
 * Starting wording for everything clients read that isn't a rate or a policy. Every value
 * here can be changed in Staff > Wording; these are only the defaults.
 */
import type { Service } from "./types";

export type Tile = { title: string; sub: string; link: string; icon: string };
export type Promise_ = { title: string; text: string };
export type HeroPhoto = { url: string; credit: string };
export type Stat = { value: string; label: string };
export type JourneyStep = { title: string; text: string };
export type ServiceCard = { title: string; sub: string; link: string; items: string[] };
export type HomepageText = {
  kicker: string;
  tagline: string;
  headline: string;
  subline: string;
  cta_quote: string;
  cta_track: string;
  hero_note: string;
  /** Photos that fade into each other in the banner. A photo uploaded in the banner slot comes first. */
  hero_photos: HeroPhoto[];
  /** Numbers strip under the hero banner. */
  stats: Stat[];
  journey_heading: string;
  journey_text: string;
  journey: JourneyStep[];
  /** Caption on the sample tracking card in the hero. */
  card_caption: string;
  gallery_kicker: string;
  gallery_heading: string;
  gallery_text: string;
  tiles_heading: string;
  tiles: Tile[];
  services_heading: string;
  services_intro: string;
  service_cards: ServiceCard[];
  cargo_strip: string;
  stages_heading: string;
  stages_text: string;
  promises: Promise_[];
  targets_note: string;
  trust_heading: string;
  reviews_heading: string;
  cta_heading: string;
  cta_text: string;
  /** Uploaded photos (Staff > Wording > Homepage photos). Empty = built-in illustration. */
  images: { hero: string; port: string; vessel: string; car: string };
};

export type QuoteText = {
  heading: string;
  intro: string;
  clearing_note: string;
  empty_title: string;
  empty_text: string;
  disclaimers: string[];
  service_subs: Record<Service, string>;
};

export type PagesText = {
  about_intro: string;
  about_how: string;
  terms: string;
  privacy: string;
  signup_intro: string;
  cargo_intro: string;
  /** Menu link to the client's own files. */
  nav_shipments: string;
  app_intro: string;
  app_android: string;
  app_iphone: string;
  app_note: string;
};

export type MessageTemplate = { subject: string; text: string };
export type MessagesText = {
  email_greeting: string;
  email_footer: string;
  sms_prefix: string;
  templates: Record<string, MessageTemplate>;
};

export const HOMEPAGE_DEFAULT: HomepageText = {
  kicker: "CLEAR NOW NOW",
  tagline: "SHIP · CLEAR · DELIVER",
  headline: "Your cargo. Your money. Your peace of mind.",
  subline: "Ship and clear your vehicles and containers with confidence. Transparent pricing, verified receipts and tracking from pickup to delivery.",
  cta_quote: "Get an instant quote",
  cta_track: "Track my shipment",
  hero_note: "No hidden charges. Any extra charge comes with the official document, and you approve it first.",
  hero_photos: [
    { url: "https://images.unsplash.com/photo-1590496793907-4d66e2994b4d", credit: "Container ship loaded at dusk, Unsplash" },
    { url: "https://images.unsplash.com/photo-1522674149721-b0191358dc5c", credit: "Vehicles on a cargo ship, Unsplash" },
    { url: "https://images.unsplash.com/photo-1670121180530-cfcba4438038", credit: "Container carrier at the terminal, Nathan Cima on Unsplash" },
  ],
  stats: [
    { value: "14", label: "stages tracked, each with proof" },
    { value: "1 min", label: "to an itemised quote" },
    { value: "4", label: "staged payments, each with a receipt" },
    { value: "0", label: "hidden charges" },
  ],
  journey_heading: "From a US lot to your door",
  journey_text: "One team, one price and one portal for the whole journey. You see where your car is at every step.",
  journey: [
    { title: "Picked up in the US", text: "Towed from the seller or auction with photos and a condition report." },
    { title: "Shipped to Lagos", text: "RoRo or container, insured, with Form M registered before it sails." },
    { title: "Cleared at the port", text: "PAAR, duty paid to Customs through the bank, examination and release." },
    { title: "Delivered to you", text: "Driven or trucked to your door, with a signed handover." },
  ],
  card_caption: "Example of what you see in your portal",
  gallery_kicker: "Port · Vessel · Your cargo",
  gallery_heading: "We handle the hard part at the port",
  gallery_text: "Our team and licensed agent work the terminal for you: duty, examination, release and gate-out, with a photo or paper for every step.",
  tiles_heading: "What would you like us to handle?",
  tiles: [
    { title: "Ship my car", sub: "USA to Nigeria", link: "/quote?service=ship_only", icon: "🚗" },
    { title: "Clear my car", sub: "Already shipped", link: "/quote?service=clear_only", icon: "📋" },
    { title: "Ship a container", sub: "International freight", link: "/cargo?service=ship_and_clear", icon: "📦" },
    { title: "Clear a container", sub: "Customs and port clearance", link: "/cargo?service=clear_only", icon: "🛃" },
    { title: "Ship, clear and deliver", sub: "Complete door-to-door service", link: "/quote?service=full", icon: "🚚" },
  ],
  services_heading: "Car services compared",
  services_intro: "Take the full package, or only the part you need. Each service lists exactly what is included and what isn't.",
  service_cards: [
    { title: "Full service", sub: "Ship, clear and deliver to your doorstep.", link: "/quote?service=full", items: ["Pickup with photos and condition report", "Form M registered before shipping", "PAAR, duty and Customs release", "Door delivery with signed handover"] },
    { title: "Shipping only", sub: "From the US seller to the Lagos port.", link: "/quote?service=ship_only", items: ["US towing and export filing", "RoRo or container booking", "Marine insurance", "Original papers handed over in Lagos"] },
    { title: "Clearing only", sub: "Already shipped your vehicle? We handle Customs and the port.", link: "/quote?service=clear_only", items: ["Bill of lading checked by our licensed agent", "PAAR and duty paid to Customs", "Examination and release", "Released to you at the port"] },
    { title: "Clearing and delivery", sub: "From the Nigerian port to your doorstep.", link: "/quote?service=clear_deliver", items: ["Everything in Clearing only", "Gate-out with driver details", "Door delivery in Lagos and Ogun", "Full paper pack for registration"] },
  ],
  cargo_strip: "Containers and commercial cargo (20ft, 40ft or shared): priced by our licensed agent after checking the goods, HS code and permits.",
  stages_heading: "You see every stage",
  stages_text: "Every step from booking to your door, each with its proof, updated by our team as it happens. You get SMS and email at each step, and WhatsApp if you choose.",
  promises: [
    { title: "Price in a minute", text: "An itemised estimate for the whole journey before you book, showing what goes to Customs, suppliers and us. No account needed." },
    { title: "Proof at every stage", text: "A stage turns green only when its receipt, photo or document is in your portal." },
    { title: "Pay in four stages", text: "Each bill is tied to a real amount and comes with its official receipt. Duty is paid to Customs through the bank." },
    { title: "Papers ready before arrival", text: "Form M is registered before your shipment sails and the PAAR is worked on while it is at sea, so clearing can start when it lands." },
  ],
  targets_note: "Timelines are targets, not guarantees: Customs, the shipping line and the terminal set their own pace. If anything is delayed, your portal shows why, who is responsible and the new date.",
  trust_heading: "Who you are dealing with",
  reviews_heading: "What our clients say",
  cta_heading: "What will your shipment cost, door to door?",
  cta_text: "Left-hand drive and within the age limit. Enter the VIN or the make and model to see your itemised price.",
  images: { hero: "", port: "", vessel: "", car: "" },
};

export const QUOTE_DEFAULT: QuoteText = {
  heading: "Your car, priced in a minute",
  intro: "Shipping from the US, clearing at Lagos, or both. You'll see one estimated price, line by line, and when each part is paid.",
  clearing_note: "For a car already on its way or already in Lagos. Your Form M must have been opened before the car was shipped; penalties for a late Form M are not covered in this price.",
  empty_title: "Your price shows here",
  empty_text: "One estimated total, line by line, with the payment each line falls in and when you pay it. No account needed. To book, you create an account and your file opens at stage 1.",
  disclaimers: [
    "This is an estimate. Customs duty, levies and VAT are set by Nigeria Customs on the PAAR, and that figure is final.",
    "Duty is worked out at the Customs exchange rate. US$ costs use our customer rate. Both are shown above and can move after the hold date.",
    "Customs may value the car above the price you paid.",
    "Storage, demurrage and charges from a Customs query or late payment are extra.",
    "Freight and US costs are held until the date shown, subject to space on the sailing.",
    "Clearing is done under a Customs licensed agent, named in your agreement.",
  ],
  service_subs: {
    full: "We ship from the US, clear and deliver to your door",
    ship_only: "We ship; you take the papers in Lagos and clear yourself",
    ship_support: "We ship and help with Form M and an agent referral",
    clear_only: "Your car is already shipped; we clear it at the port",
    clear_deliver: "Already shipped; we clear it and deliver it",
  },
};

export const PAGES_DEFAULT: PagesText = {
  about_intro:
    "Clear Now Now ships cars from the United States to Nigeria, clears them through Nigeria Customs under a licensed agent, and delivers them to your door. Every stage is recorded with proof in your portal, and every naira you pay is matched to an official receipt.",
  about_how: `## How we work
- Duty is paid to Nigeria Customs through the bank, in your name, using the PAAR figure.
- Third-party costs (freight, terminal, shipping line) are passed on at cost with receipts. Our fee is shown separately.
- If a real cost comes in lower than quoted, the difference is yours.
- We give target dates, not guarantees: Customs, the port and the shipping lines set many of the timings.`,
  terms: `These terms cover your use of the Clear Now Now portal, operated by {legal_name}. Each booking is also covered by a service agreement you accept when booking (current version {agreement_version}), which you can read again from your file at any time.

## Your account
- Give true details. The importer named on a booking must be the person or company on the Form M and bill of lading.
- Keep your password private. Tell us at once if you think someone else has used your account.

## Quotes
Instant quotes are estimates. Customs duty is set by Nigeria Customs on the PAAR. A quote marked indicative depends on rates still being confirmed. We confirm a firm quote at stage 3. {policy:fx_after_hold}

## Payments
You pay in stages, each shown in your portal with what it covers. {policy:extra_charges}

## Refunds and cancellation
See the Refunds and cancellation page. {policy:cancellation}

## Our responsibility
We are responsible for the work we do and for delays we cause. We are not responsible for decisions of Nigeria Customs, terminals, shipping lines or banks, but we will tell you about them promptly and help you through them. [to confirm with lawyer: liability limits]

## Complaints and law
{policy:complaints} These terms are governed by the laws of the Federal Republic of Nigeria. [to confirm with lawyer]`,
  privacy: `{legal_name} is the controller of the personal data you give us through this portal. We follow the Nigeria Data Protection Act 2023. Contact for privacy questions: {email}.

## What we collect and why
- Your name, phone and email: to run your account and send updates you ask for.
- ID and tax ID (TIN): needed by law for the Form M and Customs clearance in the importer's name.
- Car documents (title, invoice, bill of lading): to ship and clear the car.
- Payment records: to account for your money. Card details are handled by Paystack and never reach us.

We do not collect your BVN. Your bank asks for it directly when the Form M is opened.

## Who sees it
- Only staff who need it. ID and tax documents can be opened only by staff whose role allows it, and every opening is logged.
- Nigeria Customs, your bank, the licensed agent, the shipping line and our US partners, only as needed to move your shipment.
- SMS, WhatsApp and email providers, to deliver messages. WhatsApp updates are sent only if you opt in.

## How we protect it
Uploaded files are encrypted when stored, download links expire after a short time, staff accounts use two-step sign-in, and all access is recorded in an audit log.

## How long we keep it
ID and tax documents are deleted {retention_days} days after your file closes. Financial records are kept for as long as Nigerian tax law requires. [to confirm]

## Your rights
You can ask to see, correct or delete your data, or object to how we use it, by writing to {email}. You can also complain to the Nigeria Data Protection Commission.`,
  signup_intro: "Manage your shipments from anywhere in the world: quotes, documents, payments and every stage in one place.",
  nav_shipments: "My shipments",
  app_intro: "Track your shipments, pay bills and message our team from your home screen. The app is free, takes a few seconds to add, and updates itself.",
  app_android: `- Open this page in Chrome.
- Tap Install app below, or tap the menu (three dots) and choose Install app.
- Tap Install. The Clear Now Now icon appears on your home screen.`,
  app_iphone: `- Open this page in Safari.
- Tap the Share button (the square with an arrow pointing up) at the bottom of the screen.
- Scroll down and tap Add to Home Screen, then tap Add. The Clear Now Now icon appears on your home screen.`,
  app_note: "Google Play and App Store versions are coming. The app you add today keeps working and always has our latest features.",
  cargo_intro:
    "General cargo is priced by hand, not by our car calculator. Duty depends on the exact goods (the HS code), and some goods need permits before they arrive. Tell us what you are bringing in and our licensed agent will reply with a written quote.",
};

/** Client messages (SMS, WhatsApp and email). Words in {braces} are filled in for each client. */
export const MESSAGES_DEFAULT: MessagesText = {
  email_greeting: "Hello {name},",
  email_footer: "See your file: {link}\n\nClear Now Now · Ship · Clear · Deliver",
  sms_prefix: "Clear Now Now:",
  templates: {
    booking: { subject: "Booking received", text: "Your {vehicle} is booked ({ref}). Upload your documents to start the checks." },
    stage_done: { subject: "{stage}", text: "{vehicle}: {stage}. {note}" },
    bill_due: { subject: "Payment due", text: "Payment {pay} of {amount} is now due." },
    update: { subject: "Update", text: "{ref}: {note}" },
    issue: { subject: "Action needed", text: "{ref}: {note}" },
    delay: { subject: "Delay on your file", text: "{ref}: {note} Responsible: {party}. New estimated date: {date}." },
    firm_review: { subject: "Please review your firm quote", text: "{ref}: after checking your documents, the total is now {amount} ({change} from your instant quote). Please review and accept it before Payment 1." },
    firm_confirmed: { subject: "Firm quote confirmed", text: "{ref}: your firm quote is confirmed at {amount} ({change} from your instant quote)." },
    review_failed: { subject: "We need to talk about your file", text: "{ref}: our licensed agent could not pass the checks on this vehicle: {note} We'll call you to agree next steps." },
    new_message: { subject: "New message", text: "New message from the Clear Now Now team about {ref}." },
    payment_received: { subject: "Payment received", text: "We received your payment of {amount} for {label} on {ref}. Thank you. Your receipt is in your portal." },
    payment_due_soon: { subject: "Payment due tomorrow", text: "{ref}: {label} of {amount} is due by tomorrow." },
    payment_overdue: { subject: "Payment overdue", text: "{ref}: {label} of {amount} is overdue. Late payment can hold the next step, and port storage that results is charged to you." },
    extra_due: { subject: "Payment due", text: "{ref}: {label}, {amount}. Reason: {reason}. The official document is in your portal." },
    extra_review: { subject: "Please review an extra charge", text: "{ref}: we need your approval for an extra charge of {amount} ({label}). Reason: {reason}. Please review it in your portal." },
    refund_sent: { subject: "Refund sent", text: "{ref}: we have refunded {amount} ({reason}). Bank reference {reference}." },
    port_warning: { subject: "Port charges warning", text: "{ref}: {detail}. Please settle anything outstanding so we can release your shipment before more charges build up." },
    docs_needed: { subject: "Documents still needed", text: "{ref}: we still need {docs}. Upload them in the portal so we can keep your shipment moving." },
  },
};

/** What each message is for and which {words} it can use, for the editor. */
export const MESSAGE_HELP: Record<string, string> = {
  booking: "After booking. {vehicle} {ref}",
  stage_done: "Each completed stage. {vehicle} {ref} {stage} {note}",
  bill_due: "Added to the stage message when a bill is raised. {pay} {amount}",
  update: "Staff post an update. {ref} {note}",
  issue: "Staff raise an issue. {ref} {note}",
  delay: "Staff record a delay. {ref} {note} {party} {date}",
  firm_review: "Firm quote moved past the threshold. {ref} {amount} {change}",
  firm_confirmed: "Firm quote within the threshold. {ref} {amount} {change}",
  review_failed: "Agent's review not passed. {ref} {note}",
  new_message: "Staff reply in the file. {ref}",
  payment_received: "Payment confirmed. {ref} {label} {amount}",
  payment_due_soon: "Daily reminder, due within a day. {ref} {label} {amount}",
  payment_overdue: "Daily reminder, overdue. {ref} {label} {amount}",
  extra_due: "Approved debit note or allowed extra. {ref} {label} {amount} {reason}",
  extra_review: "Extra that needs the client's approval. {ref} {label} {amount} {reason}",
  refund_sent: "Refund paid. {ref} {amount} {reason} {reference}",
  port_warning: "Before storage or demurrage starts, then daily. {ref} {detail}",
  docs_needed: "Missing documents reminder. {ref} {docs}",
};

/** Fills {words}; unknown words are left as they are so a typo is visible. */
export function fill(text: string, vars: Record<string, string | number | null | undefined>) {
  return text.replace(/\{(\w+(?::\w+)?)\}/g, (m, k: string) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
}
