export type Governance = {
  finance_officer_id: string | null;
  /** Either founder may approve budgeted costs up to this. */
  either_limit: number;
  /** Emergency co-approval cap, per emergency. */
  emergency_cap: number;
  /** Hours to reconcile an emergency payment. */
  emergency_reconcile_hours: number;
  /** Several smaller costs in the same category within this many days that together pass the limit need both founders. */
  split_window_days: number;
  /** Expense categories that are founders' salaries, allowances or benefits (always both founders, never emergency). */
  founder_pay_categories: string[];
  /** Categories that can never be paid under the emergency rule. */
  emergency_excluded: string[];
  /** Either founder can freeze payouts at once; unfreezing needs both. */
  payouts_frozen: boolean;
  frozen_note: string;
  /** Company bank accounts, for the reconciliation page. Banking changes need both founders. */
  bank_accounts: { name: string; purpose: "customer_funds" | "operating" | "reserves"; bank: string; number_last4: string }[];
};

export const GOVERNANCE_DEFAULT: Governance = {
  finance_officer_id: null,
  either_limit: 100_000,
  emergency_cap: 500_000,
  emergency_reconcile_hours: 48,
  split_window_days: 7,
  founder_pay_categories: ["Salaries and wages", "Founders' salaries", "Founders' allowances", "Directors' fees", "Allowances and bonuses"],
  emergency_excluded: ["Founders' salaries", "Founders' allowances", "Directors' fees", "Dividends", "Profit distribution", "Personal", "Transfer to a founder"],
  payouts_frozen: false,
  frozen_note: "",
  bank_accounts: [
    { name: "Customer funds account", purpose: "customer_funds", bank: "[to confirm]", number_last4: "" },
    { name: "Operating account", purpose: "operating", bank: "[to confirm]", number_last4: "" },
    { name: "Reserves account", purpose: "reserves", bank: "[to confirm]", number_last4: "" },
  ],
};

