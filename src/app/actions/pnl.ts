"use server";
import { revalidatePath } from "next/cache";
import { audit, diff } from "@/lib/audit";
import { permOrError } from "@/lib/auth";
import { db, nowIso, uid } from "@/lib/db";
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
  };
  await db.insert("expenses", row);
  await audit(a.user, kind === "income" ? "income.recorded" : "expense.recorded", "expense", row.id, { after: { spent_on, category, description, amount_ngn: amount } });
  refresh();
  return { ok: kind === "income" ? "Income recorded." : "Cost recorded." };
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
export async function saveProfitShareAction(value: ProfitShare): Promise<R> {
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
  const ch = diff(before as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>);
  if (!ch.changed) return { ok: "No change." };
  await setConfig("profit_share", next, a.user.id);
  await audit(a.user, "profit_share.changed", "app_config", "profit_share", {
    before: ch.before,
    after: ch.after,
  });
  refresh();
  return { ok: "Saved. The split below uses the new figures." };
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
