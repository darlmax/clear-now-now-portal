"use server";
import { revalidatePath } from "next/cache";
import { audit, diff } from "@/lib/audit";
import { permOrError } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
import { requestApproval } from "@/lib/approvals";
import { isClosed } from "@/lib/money";
import { requestProtected } from "@/lib/protected";
import { getConfig, setConfig, type ProfitShare } from "@/lib/settings";
import { saveUpload } from "@/lib/storage";

type R = { error?: string; ok?: string } | undefined;
const str = (fd: FormData, k: string, max = 255) =>
  String(fd.get(k) ?? "")
    .trim()
    .slice(0, max);
const refresh = () => {
  for (const p of ["/admin/finance/pnl", "/admin/finance/profit-sharing", "/admin/finance/expenses", "/admin/finance", "/admin"]) revalidatePath(p);
};

/** Records a running cost (rent, salaries...) or other income for the profit and loss report. */
export async function addEntryAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("expenses.record");
  if ("error" in a) return a;
  const kind: "income" | "expense" = str(fd, "kind") === "income" ? "income" : "expense";
  const spent_on = str(fd, "spent_on", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(spent_on)) return { error: "Pick the date." };
  const category = str(fd, "category", 60) || "Other";
  const description = str(fd, "description");
  if (description.length < 3) return { error: "Say what it was for." };
  const amount = Math.round(Number(str(fd, "amount", 20).replace(/[₦,\s]/g, "")) * 100) / 100;
  if (!(amount > 0) || amount > 1e12) return { error: "Enter an amount in naira above zero." };
  if (await isClosed(spent_on)) return { error: `${spent_on.slice(0, 7)} is closed. Record it in the current month with a note, or ask both founders to reopen the month.` };
  const shipRef = str(fd, "shipment_ref", 32).toUpperCase();
  let shipment_id: string | null = null;
  if (shipRef) {
    const sh = await db.get("shipments", { ref: shipRef });
    if (!sh) return { error: `No client file ${shipRef}.` };
    shipment_id = sh.id;
  }
  const f = fd.get("file");
  let receipt_path: string | null = null;
  if (f instanceof File && f.size > 0) {
    try {
      receipt_path = (await saveUpload("expenses", f)).path;
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  const row = {
    id: uid(),
    kind,
    spent_on,
    category,
    description,
    amount_ngn: amount,
    reference: str(fd, "reference", 120),
    receipt_path,
    status: "active" as const,
    void_reason: null,
    voided_by: null,
    voided_at: null,
    created_by: a.user.id,
    created_at: nowIso(),
    shipment_id,
    approval: (kind === "income" ? "approved" : "pending") as "approved" | "pending",
    approved_by: null,
  };
  await db.insert("expenses", row);
  await audit(a.user, kind === "income" ? "income.recorded" : "expense.recorded", "expense", row.id, { after: { spent_on, category, description, amount_ngn: amount, shipment_id } });
  if (kind === "income") {
    refresh();
    return { ok: "Income recorded." };
  }
  // Spending rules: either founder up to the limit, both above it, for founder pay, or if it looks split.
  const ap = await requestApproval(a.user, {
    kind: "expense",
    summary: `${category}: ${description}`,
    payload: { expense_id: row.id, spent_on },
    amount,
    reason: description,
    evidence: receipt_path,
    category,
  });
  refresh();
  if (ap.status === "approved") return { ok: "Cost recorded and approved (within the either-founder limit)." };
  const flags = ((ap.payload as { _gov?: { flags?: string[]; need?: string } })._gov?.flags ?? []).join(" ");
  return { ok: `Cost recorded. It counts once approved in Staff > Approvals.${flags ? ` ${flags}` : ""}${receipt_path ? "" : " No receipt attached: add one if you can."}` };
}

/** Cancels a wrong entry. Nothing is deleted: the entry stays, struck through, with the reason. */
export async function voidEntryAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("expenses.record");
  if ("error" in a) return a;
  const id = str(fd, "id", 64);
  const reason = str(fd, "reason", 500);
  if (reason.length < 5) return { error: "Give a short reason." };
  const e = await db.get("expenses", { id });
  if (!e || e.status === "void") return { error: "That entry can't be cancelled." };
  if (await isClosed(e.spent_on)) return { error: "That month is closed. Record a correcting entry in the current month instead." };
  await db.update(
    "expenses",
    { id },
    {
      status: "void",
      void_reason: reason,
      voided_by: a.user.id,
      voided_at: nowIso(),
    },
  );
  await audit(a.user, "expense.voided", "expense", id, {
    before: {
      status: "active",
      amount_ngn: e.amount_ngn,
      description: e.description,
    },
    after: { status: "void" },
    reason,
  });
  refresh();
  return { ok: "Entry cancelled." };
}

/** Saves the profit share: tax set aside, the part kept in the business, the partners and their shares, and cost categories. */
export async function saveProfitShareAction(value: ProfitShare & { effective_from?: string; reason?: string }): Promise<R> {
  const a = await permOrError("profitshare.manage");
  if ("error" in a) return a;
  const pct = (n: unknown) => Math.round(Number(n) * 100) / 100;
  const ok = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
  const next: ProfitShare = {
    tax_pct: pct(value.tax_pct),
    retain_pct: pct(value.retain_pct),
    partners: (value.partners ?? [])
      .map((p) => ({
        name: String(p.name ?? "")
          .trim()
          .slice(0, 120),
        pct: pct(p.pct),
        note: String(p.note ?? "")
          .trim()
          .slice(0, 200),
      }))
      .filter((p) => p.name || p.pct),
    categories: (await getConfig("profit_share")).categories,
  };
  if (!ok(next.tax_pct) || !ok(next.retain_pct)) return { error: "Percentages must be between 0 and 100." };
  if (next.partners.length === 0) return { error: "Add at least one partner." };
  if (next.partners.length > 20) return { error: "Up to 20 partners." };
  if (next.partners.some((p) => !p.name)) return { error: "Every partner needs a name." };
  if (next.partners.some((p) => !ok(p.pct))) return { error: "Each partner's share must be between 0 and 100%." };
  const total = Math.round(next.partners.reduce((s, p) => s + p.pct, 0) * 100) / 100;
  if (total !== 100)
    return {
      error: `Partners' shares must add up to 100%. They add up to ${total}% now.`,
    };
  const before = await getConfig("profit_share");
  const ch = diff(
    { tax_pct: before.tax_pct, retain_pct: before.retain_pct, partners: before.partners } as Record<string, unknown>,
    { tax_pct: next.tax_pct, retain_pct: next.retain_pct, partners: next.partners } as Record<string, unknown>,
  );
  const eff = /^\d{4}-\d{2}$/.test(String(value.effective_from ?? "")) ? String(value.effective_from) : new Date().toISOString().slice(0, 7);
  if (!ch.changed && eff <= new Date().toISOString().slice(0, 7)) return { ok: "No change." };
  if (await isClosed(`${eff}-01`)) return { error: `${eff} is closed. A new split can only start from an open month, so closed months keep their figures.` };
  const r = await requestProtected(
    a.user,
    { action: "profit_share", value: next, effective_from: eff },
    `Profit share from ${eff}: tax ${next.tax_pct}%, kept ${next.retain_pct}%, ${next.partners.map((p) => `${p.name} ${p.pct}%`).join(", ")}`,
    String(value.reason ?? ""),
  );
  refresh();
  return r;
}

/** Saves the expense categories staff pick from. Lines starting with "#" are group headings. */
export async function saveExpenseCategoriesAction(lines: string[]): Promise<R> {
  const a = await permOrError("expenses.record");
  if ("error" in a) return a;
  const seen = new Set<string>();
  const categories = (lines ?? [])
    .map((c) => String(c).trim().slice(0, 80))
    .filter((c) => c && (c.startsWith("#") || (!seen.has(c) && seen.add(c))))
    .slice(0, 200);
  if (!categories.some((c) => !c.startsWith("#"))) return { error: "Keep at least one category." };
  const before = await getConfig("profit_share");
  if (JSON.stringify(before.categories) === JSON.stringify(categories)) return { ok: "No change." };
  await setConfig("profit_share", { ...before, categories }, a.user.id);
  await audit(a.user, "expense_categories.changed", "app_config", "profit_share", { before: { categories: before.categories }, after: { categories } });
  refresh();
  return { ok: "Categories saved." };
}
