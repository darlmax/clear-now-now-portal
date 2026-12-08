import { audit } from "@/lib/audit";
import { staffForRoute } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { financeBook } from "@/lib/finance";

export async function GET(req: Request) {
  const u = await staffForRoute("finance.export");
  if (!u) return new Response("Not allowed", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const kind = sp.kind === "reconciliation" ? "reconciliation" : "transactions";
  const { files } = await financeBook(sp);
  const today = new Date().toISOString().slice(0, 10);
  await audit(u, "finance.exported", "finance", kind, { after: { files: files.length, filter: sp } });

  if (kind === "transactions") {
    const rows: (string | number | null)[][] = [["date", "file", "client", "type", "description", "direction", "amount_ngn", "status", "method", "reference", "approved_by"]];
    for (const { s, client, payments, actuals, refunds } of files) {
      for (const p of payments)
        rows.push([
          p.paid_at ?? p.created_at,
          s.ref,
          client?.full_name ?? "",
          p.kind === "stage" ? `Payment ${p.pay_stage}` : p.kind,
          p.label,
          "in",
          p.amount_ngn,
          p.status,
          p.method,
          p.bank_reference ?? p.reference,
          p.approved_by,
        ]);
      for (const a of actuals.filter((x) => x.status === "approved" && x.supplier_paid_at))
        rows.push([
          a.supplier_paid_at,
          s.ref,
          client?.full_name ?? "",
          "supplier payment",
          `${a.supplier}: ${a.line_key}`,
          "out",
          a.amount_ngn,
          "paid",
          "transfer",
          a.supplier_paid_ref,
          a.approved_by,
        ]);
      for (const r of refunds)
        rows.push([r.paid_at ?? r.created_at, s.ref, client?.full_name ?? "", "refund", r.reason, "out", r.amount_ngn, r.status, "transfer", r.reference, r.approved_by]);
    }
    return csvResponse(`transactions-${today}.csv`, rows);
  }

  const rows: (string | number | null)[][] = [
    [
      "file",
      "client",
      "service",
      "status",
      "line",
      "payee",
      "quoted_ngn",
      "actual_ngn",
      "variance_ngn",
      "supplier_paid",
      "file_received",
      "file_refunded",
      "file_fee_earned",
      "file_client_balance",
      "file_realized_margin",
    ],
  ];
  for (const { s, client, L } of files)
    for (const r of L.rows)
      rows.push([
        s.ref,
        client?.full_name ?? "",
        s.service,
        s.status,
        r.label,
        r.payee,
        r.quoted,
        r.actual,
        r.variance,
        r.supplierPaid ? "yes" : "no",
        L.received,
        L.refunded,
        L.feeEarned,
        L.clientBalance,
        L.realizedMargin,
      ]);
  return csvResponse(`reconciliation-${today}.csv`, rows);
}
