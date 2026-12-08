// Acceptance cases from the pre-launch report (section 06). Runs against a throw-away
// file database with the demo data:  npm run test:acceptance
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cnn-accept-"));
Object.assign(process.env, { STORAGE_DIR: dir, SEED_DEMO_DATA: "yes", DB_NAME: "", DB_USER: "", PAYSTACK_SECRET_KEY: "sk_test_x", FILE_ENCRYPTION_KEY: "11".repeat(32), APP_ENV: "staging" });

let failed = 0;
const check = (name: string, cond: boolean, detail = "") => {
  if (cond) console.log(`ok   ${name}`);
  else {
    failed++;
    console.error(`FAIL ${name}${detail ? `: ${detail}` : ""}`);
  }
};

async function main() {
  const { db, ensureReady } = await import("../src/lib/db");
  await ensureReady();
  const { unmetGates, portClock, clockLevel } = await import("../src/lib/workflow");
  const { getConfig } = await import("../src/lib/settings");
  const { requestApproval, decideApproval } = await import("../src/lib/approvals");
  const { settleByReference, markPaid } = await import("../src/lib/payments");
  const { shipmentLedger } = await import("../src/lib/finance");
  const { can } = await import("../src/lib/roles");
  const { fileHref, checkLink, saveUpload, readUpload } = await import("../src/lib/storage");
  const { getShipmentFor, loadShipmentBundle } = await import("../src/lib/portal");
  const { payment } = await import("../src/lib/factory");
  const { nextStage } = await import("../src/lib/workflow");

  const P = async (id: string) => (await db.get("profiles", { id }))!;
  const [owner, finance, ops, support, ada] = await Promise.all(["user-admin", "user-finance", "user-operations", "user-support", "user-ada"].map(P));
  const gates = await getConfig("stage_gates");
  const s = (await db.get("shipments", { id: "ship-demo" }))!;
  const s2 = (await db.get("shipments", { id: "ship-demo-2" }))!;

  // 1. Normal file: the demo full-service file is consistent and its next stage is known.
  check("normal: demo file is at a valid stage", !!nextStage(s), `stage ${s.current_stage}`);
  const b = await loadShipmentBundle(s);
  const L0 = shipmentLedger(s, b.quote, b.payments, b.actuals, b.refunds);
  check("normal: fee is kept apart from pass-through", L0.fee > 0 && L0.passQuoted > L0.fee);

  // 2. Missing document: clearing file at stage 1 cannot pass "documents checked".
  const b2 = await loadShipmentBundle(s2);
  const miss = unmetGates(s2, b2, gates);
  check("missing doc: documents gate blocks", miss.some((m) => /document|upload/i.test(m)), miss.join(" | "));
  check("manual review: rebuilt-title file needs agent review", s2.review_status === "pending" && miss.some((m) => /review/i.test(m)));

  // 3. Unpaid bill: payment gate blocks the matching stage.
  const testShip = { ...s, id: "accept-ship", current_stage: 4 };
  const payGate = unmetGates(testShip, { payments: [], documents: b.documents }, gates);
  check("unpaid bill: US pickup waits for payment 1", nextStage(testShip)?.key === "us_pickup" && payGate.some((m) => /payment 1/i.test(m)), payGate.join(" | "));

  // 4. Authorised exception: only roles with override rights.
  check("exception: operations may override a gate", can(ops.role, "stages.override"));
  check("exception: support may not override", !can(support.role, "stages.override"));
  check("exception: support may not open ID documents", !can(support.role, "docs.sensitive"));

  // 5. Debit note: maker-checker, then due.
  const dn = payment({ id: "pay-dn", shipment_id: s.id, pay_stage: 3, kind: "debit_note", label: "Customs debit note DN-1", amount_ngn: 85000, status: "pending_approval", reason: "Valuation uplift on PAAR query", contractual: true, created_by: ops.id, due_at: new Date().toISOString(), created_at: new Date().toISOString() });
  await db.insert("payments", dn);
  const apDn = await requestApproval(ops, { kind: "extra_bill", summary: "Debit note", payload: { payment_id: dn.id }, shipmentId: s.id, amount: 85000, reason: "Valuation uplift on PAAR query" });
  const self = await decideApproval(ops, apDn.id, true, "");
  check("maker-checker: requester can't approve own bill", !!self.error);
  const byFinance = await decideApproval(finance, apDn.id, true, "Checked against DN");
  check("debit note: approved by finance becomes due", !byFinance.error && (await db.get("payments", { id: dn.id }))?.status === "due", byFinance.error);
  const clientView = await loadShipmentBundle(s, { forClient: true });
  check("client sees approved debit note", clientView.payments.some((p) => p.id === dn.id));

  // 6. Extra bill not in the agreement: client must approve first.
  const ex = payment({ id: "pay-ex", shipment_id: s.id, pay_stage: 3, kind: "extra", label: "Extra towing", amount_ngn: 40000, status: "pending_approval", reason: "Car would not start at the yard", contractual: false, created_by: ops.id, due_at: new Date().toISOString(), created_at: new Date().toISOString() });
  await db.insert("payments", ex);
  const hidden = await loadShipmentBundle(s, { forClient: true });
  check("extra bill hidden from client until approved", !hidden.payments.some((p) => p.id === ex.id));
  const apEx = await requestApproval(ops, { kind: "extra_bill", summary: "Extra", payload: { payment_id: ex.id }, shipmentId: s.id, amount: 40000, reason: "Car would not start" });
  await decideApproval(owner, apEx.id, true, "ok");
  check("extra bill: waits for client approval", (await db.get("payments", { id: ex.id }))?.status === "awaiting_client");

  // 7. Partial / wrong-amount payment and duplicate webhook.
  const pf = (amountKobo: number) => async () => new Response(JSON.stringify({ status: true, data: { status: "success", reference: dn.reference, currency: "NGN", amount: amountKobo } }));
  (globalThis as { fetch: unknown }).fetch = pf(85000 * 100 - 100000);
  await settleByReference(dn.reference, "webhook charge.success");
  check("partial payment: wrong amount is not marked paid", (await db.get("payments", { id: dn.id }))?.status === "due");
  (globalThis as { fetch: unknown }).fetch = pf(85000 * 100);
  await settleByReference(dn.reference, "webhook charge.success");
  await settleByReference(dn.reference, "webhook charge.success (repeat)");
  await settleByReference(dn.reference, "browser return");
  const paidRows = (await db.list("audit_log", { where: { action: "payment.paid", entity_id: dn.id } })).length;
  check("duplicate webhook: paid exactly once", (await db.get("payments", { id: dn.id }))?.status === "paid" && paidRows === 1, `audit rows ${paidRows}`);
  const events = await db.list("payment_events", { where: { reference: dn.reference } });
  check("payment events logged (rejected, paid, duplicates)", events.length >= 4 && events.some((e) => e.result.startsWith("duplicate")));
  check("markPaid twice returns false the second time", (await markPaid((await db.get("payments", { id: dn.id }))!, "transfer")) === false);

  // 8. Refund: requested, approved by someone else, then counted.
  const r = { id: "ref-1", shipment_id: s.id, amount_ngn: 25000, reason: "Terminal charge came in lower than quoted", status: "pending_approval" as const, reference: null, requested_by: finance.id, approved_by: null, paid_at: null, created_at: new Date().toISOString() };
  await db.insert("refunds", r);
  const apR = await requestApproval(finance, { kind: "refund", summary: "Refund", payload: { refund_id: r.id }, shipmentId: s.id, amount: 25000, reason: r.reason });
  check("refund: requester can't approve", !!(await decideApproval(finance, apR.id, true, "")).error);
  await decideApproval(owner, apR.id, true, "ok");
  await db.update("refunds", { id: r.id }, { status: "paid", reference: "TRF-1", paid_at: new Date().toISOString() });
  const b3 = await loadShipmentBundle(s);
  check("refund: shows in the ledger", shipmentLedger(s, b3.quote, b3.payments, b3.actuals, b3.refunds).refunded === 25000);

  // 9. History can't be deleted.
  let blocked = false;
  try {
    await db.remove("audit_log", { id: "x" });
  } catch {
    blocked = true;
  }
  check("audit log can't be deleted", blocked);

  // 10. Another customer's file and links.
  const other = { ...ada, id: "user-someone-else" };
  check("other customer can't open the file", (await getShipmentFor(other, s.id)) === null);
  check("owner can open their file", (await getShipmentFor(ada, s.id)) !== null);
  const saved = await saveUpload(s.id, new File([Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF")], "id.pdf", { type: "application/pdf" }));
  const raw = fs.readFileSync(path.join(dir, "uploads", saved.path));
  check("uploads are encrypted at rest", !raw.toString("latin1").includes("%PDF"));
  check("encrypted upload reads back", readUpload(saved.path)?.toString("latin1").startsWith("%PDF") === true);
  const href = fileHref(saved.path)!;
  const u = new URL(href, "http://x");
  check("signed link accepted", checkLink(saved.path, u.searchParams.get("e"), u.searchParams.get("s")) === true);
  check("tampered link refused", checkLink(saved.path.replace(/.$/, "x"), u.searchParams.get("e"), u.searchParams.get("s")) === false);
  check("expired link refused", checkLink(saved.path, String(Math.floor(Date.now() / 1000) - 5), u.searchParams.get("s")) === false);
  let scriptRefused = false;
  try {
    await saveUpload(s.id, new File([Buffer.from("%PDF-1.4\n/JavaScript (app.alert(1))\n%%EOF")], "x.pdf", { type: "application/pdf" }));
  } catch {
    scriptRefused = true;
  }
  check("PDF with script refused", scriptRefused);

  // 11. Delayed file: port clock warns before storage starts.
  const pt = await getConfig("port_times");
  const arrived = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const c = portClock({ ...s, current_stage: 9, arrived_at: arrived, terminal: "PTML" }, pt);
  check("delay: port clock warns near the end of free days", !!c && clockLevel(c) !== "ok", JSON.stringify(c));

  // 12. Wording edited in the staff area reaches clients.
  const { setConfig } = await import("../src/lib/settings");
  const { setContentOverrides } = await import("../src/lib/content");
  const { stagesFor, payStagesFor, SERVICE_LABEL, docChecklist } = await import("../src/lib/stages");
  const { templateText } = await import("../src/lib/notify");
  setContentOverrides({ services: { full: { label: "Door to door" } }, stages: { full: { booked: { title: "File opened" } } }, pay: { full: { 1: { title: "Deposit" } } }, docs: { tin: { label: "Your TIN" } } });
  check("wording: service name editable", SERVICE_LABEL.full === "Door to door");
  check("wording: stage title editable", stagesFor("full")[0].title === "File opened", stagesFor("full")[0].title);
  check("wording: payment name editable", payStagesFor("full")[1].title === "Deposit");
  check("wording: document label editable", docChecklist("full").some((d) => d.label === "Your TIN"));
  setContentOverrides({});
  check("wording: blank goes back to the original", SERVICE_LABEL.full !== "Door to door");
  await setConfig("messages", { ...(await getConfig("messages")), templates: { bill_due: { subject: "x", text: "Pay {amount} now" } } }, "system");
  check("wording: message templates editable", (await templateText("bill_due", { amount: "₦5" })) === "Pay ₦5 now");

  // 13. Roles set by the owner, and the analytics dashboard.
  const roles = await import("../src/lib/roles");
  roles.setRoleOverrides({ support: { perms: ["shipments.view", "finance.view", "roles.manage"] }, r_warehouse: { label: "Warehouse", note: "", perms: ["cargo.manage"] } });
  check("roles: owner can change a role's permissions", roles.can("support", "finance.view") && !roles.can("support", "messages.client"));
  check("roles: owner-only permissions can't be given away", !roles.can("support", "roles.manage"));
  check("roles: owner keeps everything whatever is saved", roles.can("owner", "roles.manage") && roles.can("admin", "finance.export"));
  check("roles: an added role works and is listed", roles.can("r_warehouse", "cargo.manage") && !roles.can("r_warehouse", "shipments.view") && roles.staffRoles().includes("r_warehouse") && roles.ROLE_LABEL.r_warehouse === "Warehouse");
  check("roles: clients never get staff permissions", !roles.can("customer", "shipments.view"));
  roles.setRoleOverrides({});
  check("roles: built-in defaults come back when nothing is saved", roles.can("support", "messages.client") && !roles.can("support", "finance.view"));
  const { analytics } = await import("../src/lib/analytics");
  const an = await analytics({ days: "" });
  check("analytics: counts files and quotes", an.kpi.bookings >= 1 && an.kpi.quotes >= an.kpi.bookings && an.trend.length === 12, JSON.stringify({ b: an.kpi.bookings, q: an.kpi.quotes }));
  check("analytics: revenue is our fee only, never pass-through", an.kpi.feeBooked > 0 && an.kpi.feeBooked < an.rows.reduce((t, r) => t + r.quote_total_ngn, 0));

  const pnl = await import("../src/lib/pnl");
  const wide = { from: "2000-01-01", to: "2100-12-31", label: "all" };
  const [st] = (await pnl.profitAndLoss([wide])).statements;
  check("p&l: revenue is our fee plus other income, never pass-through", st.fees > 0 && st.revenue === st.fees + st.otherIncome && st.fees <= an.kpi.feeBooked, JSON.stringify(st));
  check("p&l: net profit = gross profit - running costs", st.netProfit === st.grossProfit - st.costs && st.costs > 0);
  const sh = pnl.shareOut(1_000_000, { tax_pct: 10, retain_pct: 40, partners: [{ name: "A", pct: 60, note: "" }, { name: "B", pct: 40, note: "" }], categories: [] });
  check("p&l: profit share adds up to the naira", sh.tax === 100_000 && sh.retained + sh.distributable === 900_000 && sh.partners[0].amount === 324_000 && sh.partners[1].amount === 216_000 && sh.tax + sh.retained + sh.partners.reduce((t, p) => t + p.amount, 0) === 1_000_000, JSON.stringify(sh));
  check("p&l: nothing is shared from a loss", pnl.shareOut(-50_000, { tax_pct: 0, retain_pct: 40, partners: [{ name: "A", pct: 100, note: "" }], categories: [] }).partners[0].amount === 0);
  const pp = pnl.periods("last_month", undefined, undefined, new Date(2026, 0, 15));
  check("p&l: last month in January is December of the year before", pp.cur.from === "2025-12-01" && pp.cur.to === "2025-12-31" && pp.prev.from === "2025-11-01");
  check("roles: finance sees P&L and records costs, only the owner sets the profit share", can("finance", "pnl.view") && can("finance", "expenses.record") && !can("finance", "profitshare.manage") && can("owner", "profitshare.manage") && !can("support", "pnl.view"));

  fs.rmSync(dir, { recursive: true, force: true });
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll acceptance checks passed");
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
