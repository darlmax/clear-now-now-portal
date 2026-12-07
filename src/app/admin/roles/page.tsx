import { RolesEditor } from "@/components/RolesEditor";
import { requirePerm } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEFAULT_MATRIX, LEVEL_LABEL, MODULES, OWNER_ONLY, PERMS, permsOf, ROLE_LABEL, ROLE_NOTE, staffRoles, STAFF_ROLES } from "@/lib/roles";
import type { StaffRole } from "@/lib/types";

export const metadata = { title: "Staff · Roles" };

export default async function RolesPage() {
  await requirePerm("roles.manage", "/admin/roles");
  const profiles = await db.list("profiles");
  const roles = staffRoles().map((key) => ({
    key,
    label: ROLE_LABEL[key],
    note: ROLE_NOTE[key],
    perms: permsOf(key),
    builtIn: (STAFF_ROLES as string[]).includes(key),
    holders: profiles.filter((p) => p.active !== false && (p.role === key || (key === "owner" && p.role === "admin"))).length,
    defaults: (STAFF_ROLES as string[]).includes(key) ? DEFAULT_MATRIX[key as StaffRole] : undefined,
  }));
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Roles and permissions</h1>
        <p className="mt-1 max-w-3xl text-ink-2">
          Choose which parts of the staff area each role can open and what it can do there: view, create and edit, approve, export or manage. Staff get a role in Staff &amp; users. Every page and action checks these on the server, and every change is in the audit log.
        </p>
        <p className="mt-2 max-w-3xl text-sm text-ink-2">
          The Owner role always has everything, so the business can&apos;t be locked out. Two-person approval still applies: whoever asks for a payment, refund or rate change can&apos;t approve it themselves, whatever their role.
        </p>
      </div>
      <RolesEditor roles={roles} modules={MODULES} levels={LEVEL_LABEL} permText={PERMS} ownerOnly={OWNER_ONLY} />
    </div>
  );
}
