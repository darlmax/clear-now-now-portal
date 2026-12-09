"use server";
import { revalidatePath } from "next/cache";
import { permOrError } from "@/lib/auth";
import { db } from "@/lib/db";
import { isCustomRole, OWNER_ONLY, PERMS, STAFF_ROLES, type Perm, type RoleOverrides } from "@/lib/roles";
import { requestProtected } from "@/lib/protected";
import { getConfig } from "@/lib/settings";

type R = { error?: string; ok?: string } | undefined;

/**
 * Saves what every role can see and do (Staff > Roles). Owner only. The Owner role itself is
 * never changed, owner-only permissions are never given away, and a role still held by a staff
 * member can't be removed. Every change is in the audit log.
 */
export async function saveRolesAction(next: RoleOverrides): Promise<R> {
  const a = await permOrError("roles.manage");
  if ("error" in a) return a;
  if (!next || typeof next !== "object") return { error: "Nothing to save." };
  const out: RoleOverrides = {};
  for (const [key, def] of Object.entries(next)) {
    if (key === "owner") continue;
    const builtIn = (STAFF_ROLES as string[]).includes(key);
    if (!builtIn && !isCustomRole(key)) return { error: `Unknown role "${key}".` };
    const label = String(def?.label ?? "").trim().slice(0, 40);
    if (!builtIn && !label) return { error: "Every added role needs a name." };
    const perms = Array.isArray(def?.perms) ? (def.perms.filter((p) => p in PERMS && !OWNER_ONLY.includes(p as Perm)) as Perm[]) : undefined;
    out[key] = { ...(label ? { label } : {}), note: String(def?.note ?? "").trim().slice(0, 200), ...(perms ? { perms } : {}) };
  }
  const before = await getConfig("roles");
  const removed = Object.keys(before).filter((k) => isCustomRole(k) && !out[k]);
  if (removed.length) {
    const holders = (await db.list("profiles")).filter((p) => removed.includes(p.role) && p.active !== false);
    if (holders.length) return { error: `Move ${holders.map((h) => h.full_name).join(", ")} to another role first.` };
  }
  if (JSON.stringify(before) === JSON.stringify(out)) return { ok: "No change." };
  const changed = [...new Set([...Object.keys(before), ...Object.keys(out)])].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(out[k]));
  const r = await requestProtected(a.user, { action: "roles_save", roles: out }, `Change permissions for ${changed.map((k) => out[k]?.label || before[k]?.label || k).join(", ")}`, "");
  revalidatePath("/admin", "layout");
  return r;
}
