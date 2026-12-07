"use server";
import { revalidatePath } from "next/cache";
import { requestApproval } from "@/lib/approvals";
import { permOrError } from "@/lib/auth";
import { db, uid } from "@/lib/db";
import { parseCsv } from "@/lib/csv";
import { saveUpload } from "@/lib/storage";
import type { TableName } from "@/lib/types";

type R = { error?: string; ok?: string } | undefined;

/**
 * Every rate change is a proposal: old and new values, who asked and why, then a second
 * authorised person approves before quotes use it (maker-checker). Older quotes keep the
 * rates they were made with.
 */
export async function proposeSettingsAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("rates.propose");
  if ("error" in a) return a;
  const reason = String(fd.get("reason") ?? "").trim();
  if (reason.length < 5) return { error: "Say why these rates are changing (e.g. agent confirmed on 7 Dec, rate card attached)." };
  const rows = await db.list("rate_settings");
  const changes: { key: string; label: string; field: string; before: unknown; after: unknown }[] = [];
  for (const r of rows) {
    const raw = fd.get(`v_${r.key}`);
    if (raw !== null) {
      const v = Number(raw);
      if (!Number.isFinite(v) || v < 0) return { error: `${r.label}: enter a number.` };
      if (v !== Number(r.value)) changes.push({ key: r.key, label: r.label, field: "value", before: Number(r.value), after: v });
    }
    const src = fd.get(`s_${r.key}`);
    if (src !== null && String(src).trim() !== r.source) changes.push({ key: r.key, label: r.label, field: "source", before: r.source, after: String(src).trim().slice(0, 250) });
    const eff = fd.get(`d_${r.key}`);
    if (eff !== null && (String(eff) || null) !== r.effective_date) changes.push({ key: r.key, label: r.label, field: "effective_date", before: r.effective_date, after: String(eff) || null });
    const ver = fd.get(`ok_${r.key}`) === "on";
    if (r.verify && ver !== Boolean(r.verified_at)) changes.push({ key: r.key, label: r.label, field: "verified", before: Boolean(r.verified_at), after: ver });
  }
  if (!changes.length) return { error: "Nothing changed." };
  let evidence: string | null = null;
  const f = fd.get("file");
  if (f instanceof File && f.size > 0) {
    try {
      evidence = (await saveUpload("rates", f)).path;
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  const summary = changes.map((c) => `${c.label} ${c.field === "verified" ? (c.after ? "marked verified" : "unverified") : `${c.field}: ${c.before ?? "—"} → ${c.after ?? "—"}`}`).join("; ");
  await requestApproval(a.user, { kind: "rate_change", summary: summary.slice(0, 240), payload: { target: "settings", changes }, reason, evidence });
  revalidatePath("/admin/rates");
  return { ok: `${changes.length} change${changes.length > 1 ? "s" : ""} sent for approval.` };
}

const COLS: Partial<Record<TableName, { cols: string[]; num: string[] }>> = {
  freight_lanes: { cols: ["us_port", "method", "size_class", "usd", "supplier", "currency", "valid_until", "exclusions", "verified_at"], num: ["usd"] },
  towing_zones: { cols: ["label", "zip_from", "zip_to", "us_port", "usd", "supplier", "currency", "valid_until", "exclusions", "verified_at"], num: ["usd", "zip_from", "zip_to"] },
  delivery_zones: { cols: ["name", "ngn", "sort", "supplier", "currency", "valid_until", "exclusions", "verified_at"], num: ["ngn", "sort"] },
  reference_values: { cols: ["make", "model", "year_from", "year_to", "usd"], num: ["usd", "year_from", "year_to"] },
};

function normalise(table: TableName, raw: Record<string, unknown>[]): { rows?: Record<string, unknown>[]; error?: string } {
  const def = COLS[table];
  if (!def) return { error: "That table can't be edited here." };
  const rows: Record<string, unknown>[] = [];
  for (const r of raw) {
    const row: Record<string, unknown> = { id: typeof r.id === "string" && r.id ? r.id : uid() };
    for (const c of def.cols) {
      let v = r[c];
      if (def.num.includes(c)) {
        v = Number(v);
        if (!Number.isFinite(v as number)) return { error: `Enter a number for ${c}.` };
      } else if (c === "valid_until" || c === "verified_at") v = v ? String(v).slice(0, c === "valid_until" ? 10 : 32) : null;
      else v = v == null ? "" : String(v).trim().slice(0, 250);
      row[c] = v;
    }
    rows.push(row);
  }
  return { rows };
}

export async function proposeTableAction(table: string, raw: Record<string, unknown>[], reason: string): Promise<R> {
  const a = await permOrError("rates.propose");
  if ("error" in a) return a;
  if (reason.trim().length < 5) return { error: "Say why (e.g. new Grimaldi rate card valid to 31 Jan)." };
  const t = table as TableName;
  const n = normalise(t, raw);
  if (n.error) return { error: n.error };
  const current = (await db.list(t as "freight_lanes")) as unknown as Record<string, unknown>[];
  const byId = new Map(current.map((c) => [String(c.id), c]));
  const changed = n.rows!.filter((r) => {
    const c = byId.get(String(r.id));
    return !c || Object.keys(r).some((k) => String(c[k] ?? "") !== String(r[k] ?? ""));
  });
  const removed = current.filter((c) => !n.rows!.some((r) => r.id === c.id));
  if (!changed.length && !removed.length) return { error: "Nothing changed." };
  await requestApproval(a.user, {
    kind: "rate_change",
    summary: `${table.replace(/_/g, " ")}: ${changed.length} row(s) added or changed, ${removed.length} removed`,
    payload: { target: t, rows: n.rows, before: current, changed: changed.map((r) => r.id), removed: removed.map((r) => r.id) },
    reason: reason.trim(),
  });
  revalidatePath("/admin/rates");
  return { ok: "Sent for approval. Quotes use the new rates once a second person approves." };
}

/** Bulk upload: paste or upload a CSV with a header row using the column names shown. */
export async function proposeTableCsvAction(_: R, fd: FormData): Promise<R> {
  const table = String(fd.get("table") ?? "") as TableName;
  const def = COLS[table];
  if (!def) return { error: "Choose a table." };
  const f = fd.get("csv");
  const text = f instanceof File && f.size > 0 ? await f.text() : String(fd.get("csv_text") ?? "");
  const grid = parseCsv(text).map((r) => r.map((c) => c.trim()));
  if (grid.length < 2) return { error: "The CSV needs a header row and at least one data row." };
  const head = grid[0];
  const missing = def.cols.filter((c) => !["supplier", "currency", "valid_until", "exclusions", "verified_at", "sort"].includes(c) && !head.includes(c));
  if (missing.length) return { error: `Missing columns: ${missing.join(", ")}. Use: ${def.cols.join(", ")}.` };
  const rows = grid.slice(1).map((r) => Object.fromEntries(r.map((v, i) => [head[i], v])));
  const mode = fd.get("mode") === "add" ? "add" : "replace";
  const current = mode === "add" ? ((await db.list(table as "freight_lanes")) as unknown as Record<string, unknown>[]) : [];
  return proposeTableAction(table, [...current, ...rows], String(fd.get("reason") ?? ""));
}
