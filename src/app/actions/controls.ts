"use server";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { permOrError, requireStaff } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { alertFounders, getGovernance, govOf, isFounder, type Governance } from "@/lib/governance";
import { isClosed, monthlyShares, moneyPosition, reconciliationFor, thisMonth } from "@/lib/money";
import { profitAndLoss } from "@/lib/pnl";
import { requestProtected } from "@/lib/protected";
import { getConfig, setConfig } from "@/lib/settings";
import type { BankLine, Liability } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;
const str = (fd: FormData, k: string, max = 255) => String(fd.get(k) ?? "").trim().slice(0, max);
const money = (v: string) => Math.round(Number(String(v).replace(/[₦,\s]/g, "")) * 100) / 100;
const refresh = () => {
  for (const p of ["/admin/finance", "/admin/finance/money", "/admin/finance/bank", "/admin/governance", "/admin/approvals", "/admin"]) revalidatePath(p);
};

/* ---------------- Liabilities: tax, accrued bills, chargebacks ---------------- */

export async function addLiabilityAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("expenses.record");
  if ("error" in a) return a;
  const kind = (["tax", "accrued", "chargeback", "other"] as const).find((k) => k === fd.get("kind")) ?? "other";
  const amount = money(str(fd, "amount", 20));
  const description = str(fd, "description");
  if (!(amount > 0)) return { error: "Enter the amount." };
  if (description.length < 3) return { error: "Say what it is." };
  let shipment_id: string | null = null;
  let payment_id: string | null = null;
  const ref = str(fd, "payment_ref", 64);
  if (kind === "chargeback") {
    const pay = ref ? await db.get("payments", { reference: ref }) : null;
    if (!pay) return { error: "Enter the payment reference the chargeback is against." };
    payment_id = pay.id;
    shipment_id = pay.shipment_id;
  }
  const row: Liability = {
    id: uid(),
    kind,
    description,
    amount_ngn: amount,
    due_on: /^\d{4}-\d{2}-\d{2}$/.test(str(fd, "due_on", 10)) ? str(fd, "due_on", 10) : null,
    shipment_id,
    payment_id,
    status: "open",
    paid_at: null,
    paid_ref: null,
    created_by: a.user.id,
    created_at: nowIso(),
  };
  await db.insert("liabilities", row);
  await audit(a.user, "liability.recorded", "liability", row.id, { shipmentId: shipment_id, after: row });
  if (kind === "chargeback") await alertFounders("Chargeback recorded", `${a.user.full_name} recorded a ₦${amount.toLocaleString()} chargeback against payment ${ref}: ${description}`, "/admin/finance/money");
  refresh();
  return { ok: "Recorded. It is held back from what can be distributed until paid." };
}

export async function settleLiabilityAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("expenses.record");
  if ("error" in a) return a;
  const l = await db.get("liabilities", { id: str(fd, "id", 64) });
  if (!l || l.status !== "open") return { error: "Not open." };
  const void_ = fd.get("void") === "1";
  const ref = str(fd, "reference", 120);
  if (!ref) return { error: void_ ? "Give a reason for cancelling it." : "Enter the bank reference of the payment." };
  await db.update("liabilities", { id: l.id }, { status: void_ ? "void" : "paid", paid_at: nowIso(), paid_ref: ref });
  await audit(a.user, void_ ? "liability.voided" : "liability.paid", "liability", l.id, { before: { status: "open" }, after: { status: void_ ? "void" : "paid", ref } });
  refresh();
  return { ok: void_ ? "Cancelled; the reason is on record." : "Marked paid. Match it to the bank line on the Bank page." };
}

/** Loans and borrowing need both founders (Founders' Agreement section 7). */
export async function proposeLoanAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("expenses.record");
  if ("error" in a) return a;
  const amount = money(str(fd, "amount", 20));
  const description = str(fd, "description");
  if (!(amount > 0) || description.length < 3) return { error: "Enter the lender, purpose and amount." };
  const due = str(fd, "due_on", 10);
  const r = await requestProtected(a.user, { action: "loan", description, amount_ngn: amount, due_on: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null }, `Loan: ${description}, ₦${amount.toLocaleString()}`, str(fd, "reason"));
  refresh();
  return r;
}

/* ---------------- Bank reconciliation (compulsory from day one) ---------------- */

async function bankGuard() {
  const a = await permOrError("finance.view");
  if ("error" in a) return a;
  if (!(isFounder(a.user) || a.user.role === "finance" || (await getGovernance()).finance_officer_id === a.user.id)) return { error: "Only the founders, finance and the finance officer reconcile the bank." };
  return a;
}

export async function addBankLineAction(_: R, fd: FormData): Promise<R> {
  const a = await bankGuard();
  if ("error" in a) return a;
  const date = str(fd, "date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick the date on the statement." };
  if (await isClosed(date)) return { error: "That month is closed." };
  const dir = fd.get("direction") === "out" ? -1 : 1;
  const amount = money(str(fd, "amount", 20));
  if (!(amount > 0)) return { error: "Enter the amount." };
  const line: BankLine = {
    id: uid(),
    account: str(fd, "account", 60) || "Bank",
    date,
    description: str(fd, "description"),
    reference: str(fd, "reference", 120),
    amount_ngn: dir * amount,
    matched_kind: null,
    matched_id: null,
    match_note: "",
    matched_by: null,
    matched_at: null,
    created_by: a.user.id,
    created_at: nowIso(),
  };
  await db.insert("bank_lines", line);
  await audit(a.user, "bank.line_added", "bank_line", line.id, { after: line });
  refresh();
  return { ok: "Statement line added. Now match it." };
}

/** Paste the statement: one line per entry, "date, description, reference, amount" (money out negative). */
export async function importBankAction(_: R, fd: FormData): Promise<R> {
  const a = await bankGuard();
  if ("error" in a) return a;
  const account = str(fd, "account", 60) || "Bank";
  const rows = String(fd.get("csv") ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let added = 0;
  const bad: number[] = [];
  const existing = await db.list("bank_lines");
  for (const [i, raw] of rows.entries()) {
    const cells = raw.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (i === 0 && !/\d/.test(cells[0] ?? "")) continue; // header
    let date = cells[0] ?? "";
    const m = date.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (m) date = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    const amount = money(cells[cells.length - 1] ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || amount === 0 || (await isClosed(date))) {
      bad.push(i + 1);
      continue;
    }
    const reference = cells.length >= 4 ? cells[2] : "";
    const description = cells[1] ?? "";
    if (existing.some((e) => e.date === date && Number(e.amount_ngn) === amount && e.reference === reference && e.description === description)) continue;
    await db.insert("bank_lines", { id: uid(), account, date, description, reference, amount_ngn: amount, matched_kind: null, matched_id: null, match_note: "", matched_by: null, matched_at: null, created_by: a.user.id, created_at: nowIso() });
    added++;
  }
  await audit(a.user, "bank.imported", "bank_line", account, { after: { added, skipped_rows: bad } });
  refresh();
  return { ok: `${added} line${added === 1 ? "" : "s"} added.${bad.length ? ` Rows not read: ${bad.join(", ")} (date, closed month or amount).` : ""}` };
}

export async function matchBankLineAction(_: R, fd: FormData): Promise<R> {
  const a = await bankGuard();
  if ("error" in a) return a;
  const line = await db.get("bank_lines", { id: str(fd, "id", 64) });
  if (!line) return { error: "Line not found." };
  if (await isClosed(line.date)) return { error: "That month is closed." };
  if (fd.get("unmatch") === "1") {
    await db.update("bank_lines", { id: line.id }, { matched_kind: null, matched_id: null, match_note: "", matched_by: null, matched_at: null });
    await audit(a.user, "bank.unmatched", "bank_line", line.id, { before: { kind: line.matched_kind, id: line.matched_id } });
    refresh();
    return { ok: "Unmatched." };
  }
  const target = str(fd, "target", 140);
  const note = str(fd, "note");
  const [kind, id] = target.split(":") as [BankLine["matched_kind"], string];
  if (!kind) return { error: "Choose what this line is." };
  if (kind === "other" && note.length < 5) return { error: "Say what this money is (bank charge, owner capital, transfer between our accounts...)." };
  if (kind !== "other" && !id) return { error: "Choose the record it matches." };
  if (kind !== "other" && (await db.list("bank_lines")).some((l) => l.id !== line.id && l.matched_kind === kind && l.matched_id === id)) return { error: "That record is already matched to another bank line." };
  await db.update("bank_lines", { id: line.id }, { matched_kind: kind, matched_id: kind === "other" ? null : id, match_note: note, matched_by: a.user.id, matched_at: nowIso() });
  await audit(a.user, "bank.matched", "bank_line", line.id, { after: { kind, id, note } });
  refresh();
  return { ok: "Matched." };
}

/* ---------------- Closing a month ---------------- */

export async function closePeriodAction(_: R, fd: FormData): Promise<R> {
  const a = await bankGuard();
  if ("error" in a) return a;
  const month = str(fd, "month", 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: "Choose the month." };
  if (month >= thisMonth()) return { error: "A month can only be closed once it has ended." };
  if (await isClosed(`${month}-01`)) return { ok: "Already closed." };
  const rec = await reconciliationFor(month);
  if (!rec.ok) return { error: `Reconcile ${month} first: ${rec.unmatched.length} bank line(s) unmatched and ${rec.missing.length} recorded payment(s) with no bank line.` };
  const [{ statements }] = await Promise.all([profitAndLoss([{ from: `${month}-01`, to: `${month}-31`, label: month }])]);
  const summary = { ...statements[0], closed_with_lines: rec.lines.length };
  const row = await db.get("periods", { id: month });
  if (row) await db.update("periods", { id: month }, { status: "closed", closed_by: a.user.id, closed_name: a.user.full_name, closed_at: nowIso(), summary });
  else await db.insert("periods", { id: month, status: "closed", closed_by: a.user.id, closed_name: a.user.full_name, closed_at: nowIso(), summary });
  await audit(a.user, "period.closed", "period", month, { after: summary });
  refresh();
  return { ok: `${month} closed. Its figures can no longer change, and its profit share can now be distributed.` };
}

export async function reopenPeriodAction(_: R, fd: FormData): Promise<R> {
  const a = await bankGuard();
  if ("error" in a) return a;
  const month = str(fd, "month", 7);
  const r = await requestProtected(a.user, { action: "period_reopen", period: month }, `Reopen ${month}`, str(fd, "reason"));
  refresh();
  return r;
}

/* ---------------- Distributions ---------------- */

export async function proposeDistributionAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("pnl.view");
  if ("error" in a) return a;
  if (!isFounder(a.user) && a.user.role !== "finance") return { error: "A founder or finance proposes distributions." };
  const gov = await getGovernance();
  if (gov.payouts_frozen) return { error: "Payouts are frozen. Both founders must unfreeze them first." };
  const [mp, shares, dists] = await Promise.all([moneyPosition(), monthlyShares(), db.list("distributions")]);
  if (dists.some((d) => d.status === "pending")) return { error: "A distribution is already waiting for approval." };
  const closed = shares.filter((s) => s.closed);
  if (!closed.length) return { error: "Close at least one month first. Only closed, reconciled months can be distributed." };
  const amount = Math.floor(mp.available);
  if (amount <= 0) return { error: "Nothing is free to distribute after customer funds, obligations, tax and retention." };
  // Split by partner, using each month's own percentages, scaled to what is free.
  const byName = new Map<string, { pct: number; amount: number }>();
  for (const s of closed) for (const p of s.partners) byName.set(p.label, { pct: p.pct, amount: (byName.get(p.label)?.amount ?? 0) + p.amount });
  const ent = [...byName.values()].reduce((x, p) => x + p.amount, 0) || 1;
  const lines = [...byName.entries()].map(([name, v]) => ({ name, pct: v.pct, amount: Math.floor((v.amount / ent) * amount) }));
  const total = lines.reduce((x, l) => x + l.amount, 0);
  const id = uid();
  await db.insert("distributions", { id, period_from: closed[0].month, period_to: closed[closed.length - 1].month, total_ngn: total, lines, status: "pending", approval_id: null, paid_ref: null, paid_at: null, created_by: a.user.id, created_at: nowIso() });
  const r = await requestProtected(a.user, { action: "distribution", distribution_id: id }, `Distribute ₦${total.toLocaleString()} to partners (${lines.map((l) => `${l.name} ₦${l.amount.toLocaleString()}`).join(", ")})`, str(fd, "reason"));
  refresh();
  return r;
}

export async function markDistributionPaidAction(_: R, fd: FormData): Promise<R> {
  const a = await bankGuard();
  if ("error" in a) return a;
  const d = await db.get("distributions", { id: str(fd, "id", 64) });
  if (!d || d.status !== "approved") return { error: "Only an approved distribution can be marked paid." };
  const ref = str(fd, "reference", 120);
  if (!ref) return { error: "Enter the bank reference." };
  await db.update("distributions", { id: d.id }, { status: "paid", paid_ref: ref, paid_at: nowIso() });
  await audit(a.user, "distribution.paid", "distribution", d.id, { after: { ref, total: d.total_ngn } });
  refresh();
  return { ok: "Marked paid. Match it to the bank line." };
}

/* ---------------- Governance: rules, finance officer, freeze ---------------- */

export async function saveGovernanceAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("users.manage");
  if ("error" in a) return a;
  if (!isFounder(a.user)) return { error: "Only a founder can propose changes to the founders' rules." };
  const g = await getGovernance();
  const n = (k: string, d: number) => (str(fd, k) ? Math.max(0, money(str(fd, k))) : d);
  const list = (k: string, d: string[]) =>
    fd.has(k)
      ? str(fd, k, 4000)
          .split(/\n/)
          .map((x) => x.trim())
          .filter(Boolean)
      : d;
  const officer = fd.has("finance_officer_id") ? str(fd, "finance_officer_id", 64) || null : g.finance_officer_id;
  if (officer) {
    const p = await db.get("profiles", { id: officer });
    if (!p || !p.active) return { error: "Choose an active staff member as finance officer." };
    if (isFounder(p)) return { error: "The finance officer must be someone other than a founder." };
  }
  const banks = fd.has("bank_0_name")
    ? [0, 1, 2]
        .map((i) => ({
          name: str(fd, `bank_${i}_name`, 80),
          purpose: (["customer_funds", "operating", "reserves"] as const)[i],
          bank: str(fd, `bank_${i}_bank`, 80),
          number_last4: str(fd, `bank_${i}_last4`, 4).replace(/\D/g, ""),
        }))
        .filter((b) => b.name)
    : g.bank_accounts;
  const next: Partial<Governance> = {
    finance_officer_id: officer,
    either_limit: n("either_limit", g.either_limit),
    emergency_cap: n("emergency_cap", g.emergency_cap),
    emergency_reconcile_hours: n("emergency_reconcile_hours", g.emergency_reconcile_hours),
    split_window_days: n("split_window_days", g.split_window_days),
    founder_pay_categories: list("founder_pay_categories", g.founder_pay_categories),
    emergency_excluded: list("emergency_excluded", g.emergency_excluded),
    bank_accounts: banks,
  };
  const changed = Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(g[k as keyof Governance]));
  if (!changed.length) return { ok: "No change." };
  const r = await requestProtected(a.user, { action: "governance", value: Object.fromEntries(changed) }, `Change founders' rules: ${changed.map(([k]) => k.replace(/_/g, " ")).join(", ")}`, str(fd, "reason"));
  refresh();
  return r;
}

export async function saveRevenueRuleAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("pnl.view");
  if ("error" in a) return a;
  if (!isFounder(a.user)) return { error: "Only a founder can propose this." };
  const basis = fd.get("basis") === "cash" ? "cash" : "delivery";
  const before = await getConfig("revenue_rule");
  const confirmed = fd.get("confirmed") === "1";
  const note = str(fd, "note", 500);
  if (before.basis === basis && before.confirmed_by_accountant === confirmed && before.note === note) return { ok: "No change." };
  const r = await requestProtected(a.user, { action: "revenue_rule", basis, confirmed_by_accountant: confirmed, note }, `Count our fee as revenue ${basis === "cash" ? "when paid" : "when the file is delivered"}`, note);
  refresh();
  return r;
}

/** Either founder (or the finance officer) can freeze payouts at once. Unfreezing needs both founders. */
export async function freezePayoutsAction(_: R, fd: FormData): Promise<R> {
  const u = await requireStaff();
  const g = await getGovernance();
  const unfreeze = fd.get("unfreeze") === "1";
  if (!isFounder(u) && g.finance_officer_id !== u.id) return { error: "Only a founder or the finance officer can do this." };
  const reason = str(fd, "reason", 500);
  if (unfreeze) {
    if (!isFounder(u)) return { error: "Only the founders can unfreeze payouts, together." };
    const r = await requestProtected(u, { action: "payouts_unfreeze" }, "Unfreeze payouts", reason);
    refresh();
    return r;
  }
  if (reason.length < 5) return { error: "Give the reason." };
  await setConfig("governance", { ...g, payouts_frozen: true, frozen_note: `${u.full_name}: ${reason}` }, u.id);
  await audit(u, "payouts.frozen", "app_config", "governance", { reason });
  await alertFounders("Payouts frozen", `${u.full_name} froze all distributions: ${reason}`, "/admin/governance");
  refresh();
  return { ok: "Payouts frozen. Both founders have been alerted." };
}

/** Within 48 hours, a founder confirms an emergency payment is matched to its invoice and bank line. */
export async function reconcileEmergencyAction(_: R, fd: FormData): Promise<R> {
  const u = await requireStaff();
  if (!isFounder(u)) return { error: "A founder confirms the reconciliation." };
  const ap = await db.get("approvals", { id: str(fd, "id", 64) });
  const st = ap ? govOf(ap) : null;
  if (!ap || !st?.emergency) return { error: "Not an emergency payment." };
  if (st.emergency.reconciled_at) return { ok: "Already reconciled." };
  const note = str(fd, "note", 500);
  if (note.length < 5) return { error: "Say what was checked (invoice, bank line)." };
  const next = { ...st, emergency: { ...st.emergency, reconciled_at: nowIso(), reconciled_by: u.full_name } };
  await db.update("approvals", { id: ap.id }, { payload: { ...ap.payload, _gov: next } });
  await audit(u, "emergency.reconciled", "approval", ap.id, { reason: note });
  refresh();
  return { ok: "Reconciled." };
}
