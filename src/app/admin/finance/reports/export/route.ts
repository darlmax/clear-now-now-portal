import { audit } from "@/lib/audit";
import { staffForRoute } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { expenseReport, revenueReport } from "@/lib/finance-reports";
import { can } from "@/lib/roles";
import { SERVICE_LABEL } from "@/lib/stages";
import type { Service } from "@/lib/types";

/** Revenue or expense report for the chosen period and filter, as a spreadsheet. */
export async function GET(req: Request) {
  const u = await staffForRoute("finance.export");
  if (!u || !can(u.role, "pnl.view")) return new Response("Not allowed", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const filter =
    [
      sp.service && `service: ${SERVICE_LABEL[sp.service as Service] ?? sp.service}`,
      sp.source && `source: ${sp.source === "fee" ? "our fees" : "other income"}`,
      sp.cat && `category: ${sp.cat.replace(/^#/, "group ")}`,
    ]
      .filter(Boolean)
      .join(", ") || "none";
  if (sp.r === "expenses") {
    const R = await expenseReport(sp);
    await audit(u, "report.exported", "finance", "expenses", { after: { from: R.cur.from, to: R.cur.to, filter } });
    const rows: (string | number | null)[][] = [
      ["Clear Now Now: expense report"],
      ["Period", R.cur.label, `${R.cur.from} to ${R.cur.to}`],
      ["Filter", filter],
      ["Total", R.total],
      [`Total in ${R.prev.label}`, R.prevTotal],
      [],
      ["By group"],
    ];
    for (const [k, v] of R.byGroup) rows.push([k, v]);
    rows.push([], ["By category"]);
    for (const [k, v] of R.byCategory) rows.push([k, v]);
    rows.push([], ["date", "category", "description", "amount_ngn", "reference", "receipt"]);
    for (const e of R.lines) rows.push([e.spent_on, e.category, e.description, Number(e.amount_ngn), e.reference, e.receipt_path ? "yes" : "no"]);
    return csvResponse(`expense-report-${R.cur.from}-to-${R.cur.to}.csv`, rows);
  }
  const R = await revenueReport(sp);
  await audit(u, "report.exported", "finance", "revenue", { after: { from: R.cur.from, to: R.cur.to, filter } });
  const rows: (string | number | null)[][] = [
    ["Clear Now Now: revenue report"],
    ["Period", R.cur.label, `${R.cur.from} to ${R.cur.to}`],
    ["Filter", filter],
    ["Total", R.total],
    [`Total in ${R.prev.label}`, R.prevTotal],
    [],
    ["By source"],
  ];
  for (const [k, v] of R.bySource) rows.push([k, v]);
  rows.push([], ["By service"]);
  for (const [k, v] of R.byService) rows.push([k, v]);
  rows.push([], ["date", "source", "file", "client", "service", "detail", "reference", "amount_ngn"]);
  for (const l of R.lines)
    rows.push([
      l.date,
      l.source === "fee" ? "our fee" : "other income",
      l.fileRef,
      l.client,
      l.service ? (SERVICE_LABEL[l.service as Service] ?? l.service) : "",
      l.label,
      l.reference,
      l.amount,
    ]);
  return csvResponse(`revenue-report-${R.cur.from}-to-${R.cur.to}.csv`, rows);
}
