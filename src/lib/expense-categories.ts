/**
 * Suggested expense categories for a Nigerian shipping and clearing business.
 * A line starting with "# " is a group heading shown in the category list; every other line is a category.
 * Staff edit this list on Finance > Expenses ("Manage categories"); this is only the starting list.
 */
export const SUGGESTED_EXPENSE_CATEGORIES = `# Office and premises
Office rent
Service charge and estate dues
Electricity (prepaid units and bills)
Diesel and petrol for generator
Generator repairs and servicing
Water
Waste disposal (PSP)
Office cleaning and cleaning supplies
Security (guards, CCTV)
Office repairs and maintenance
# Admin and office supplies
Stationery (paper, pens, files, envelopes)
Printing and photocopying
Printer ink and toner
Office supplies (staplers, tape, batteries)
Refreshments and drinking water
Courier and dispatch
Postage
Office furniture and fittings
# Staff
Salaries and wages
Staff allowances and bonuses
Pension (employer part)
NSITF, ITF and NHF contributions
Staff training
Staff welfare and medical
Casual labour and loaders
Staff uniforms and safety gear
# Transport and travel
Fuel for company vehicles
Vehicle repairs and servicing
Vehicle papers and insurance
Taxi, bike and bus fares
Tolls and parking
Port gate passes and entry tickets
Travel and hotel
# Phone, data and tech
Phone airtime
Internet and data bundles
Software subscriptions
Website hosting and domain
SMS and WhatsApp messages
Computers and phones
IT repairs and support
# Port and clearing (not billed to a client)
Customs licence and renewal
Port and terminal registration
Association dues (ANLCA, NAGAFF)
Demurrage or storage we absorbed
Port charges we absorbed
Documentation and processing fees
# Sales and marketing
Online and social media adverts
Flyers, banners and signage
Business cards
Client gifts and promotions
Referral commissions paid
Client entertainment
# Bank and finance
Bank charges
Paystack charges
Transfer and SMS alert fees
Loan interest
Exchange rate losses
# Professional and legal
Accounting and audit fees
Legal fees
Consultants
CAC filings and annual returns
# Government, levies and insurance
Business premises permit and levies
Local government levies
Signage permit
Tax filing fees and penalties
Business insurance
Goods in transit insurance
# Other expenses
Donations
Miscellaneous
# Other income
Commission received
Interest received
Other income`;

export type CategoryGroup = { group: string; items: string[] };

/** Splits the stored list into groups. Lines before any heading go into an untitled group. */
export function groupCategories(list: string[]): CategoryGroup[] {
  const out: CategoryGroup[] = [];
  for (const raw of list) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) out.push({ group: line.replace(/^#+\s*/, ""), items: [] });
    else {
      if (!out.length) out.push({ group: "", items: [] });
      out[out.length - 1].items.push(line);
    }
  }
  return out.filter((g) => g.items.length);
}

export const suggestedList = () => SUGGESTED_EXPENSE_CATEGORIES.split("\n");
