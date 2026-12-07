import { audit } from "@/lib/audit";
import { staffForRoute } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const u = await staffForRoute("audit.export");
  if (!u) return new Response("Not allowed", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const rows = (await db.list("audit_log", { order: ["created_at", "desc"] }))
    .filter((r) => !sp.get("who") || r.actor_id === sp.get("who"))
    .filter((r) => !sp.get("from") || r.created_at >= sp.get("from")!)
    .filter((r) => !sp.get("to") || r.created_at.slice(0, 10) <= sp.get("to")!);
  await audit(u, "audit.exported", "audit_log", "-", { after: { rows: rows.length } });
  return csvResponse(`audit-${new Date().toISOString().slice(0, 10)}.csv`, [
    ["time", "actor", "role", "action", "entity", "entity_id", "shipment_id", "before", "after", "reason"],
    ...rows.map((r) => [r.created_at, r.actor_name, r.actor_role, r.action, r.entity, r.entity_id, r.shipment_id, JSON.stringify(r.before), JSON.stringify(r.after), r.reason]),
  ]);
}
