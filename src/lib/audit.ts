import "server-only";
import { db, nowIso, uid } from "./db";
import type { Profile } from "./types";

/**
 * Append-only audit trail: who, when, what changed (old and new values) and why.
 * Never throws: a failed audit write is logged loudly but doesn't lose the user's work.
 */
export async function audit(
  actor: Pick<Profile, "id" | "full_name" | "role"> | null,
  action: string,
  entity: string,
  entityId: string,
  opts: { shipmentId?: string | null; before?: unknown; after?: unknown; reason?: string | null } = {},
) {
  try {
    await db.insert("audit_log", {
      id: uid(),
      actor_id: actor?.id ?? null,
      actor_name: actor?.full_name ?? "System",
      actor_role: actor?.role ?? "system",
      action,
      entity,
      entity_id: entityId,
      shipment_id: opts.shipmentId ?? null,
      before: opts.before ?? null,
      after: opts.after ?? null,
      reason: opts.reason ?? null,
      created_at: nowIso(),
    });
  } catch (e) {
    console.error("AUDIT WRITE FAILED", action, entity, entityId, e);
  }
}

/** Only the fields that changed, for a readable before/after. */
export function diff<T extends Record<string, unknown>>(before: T, after: Partial<T>) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const k of Object.keys(after)) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) {
      b[k] = before[k];
      a[k] = after[k];
    }
  }
  return { before: b, after: a, changed: Object.keys(a).length > 0 };
}
