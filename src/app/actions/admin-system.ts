"use server";
import { revalidatePath } from "next/cache";
import { permOrError } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { sendEmail, sendSms, sendWhatsApp } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { loadDemoData, removeDemoData } from "@/lib/db";
import { IS_PRODUCTION } from "@/lib/config";

type R = { error?: string; ok?: string } | undefined;

export async function testMessageAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("system.view");
  if ("error" in a) return a;
  const admin = a.user;
  const channel = String(fd.get("channel"));
  const to = String(fd.get("to") ?? "").trim();
  if (!to) return { error: "Enter where to send the test." };
  const text = "Test message from your Clear Now Now portal. If you can read this, it works.";
  const r =
    channel === "email"
      ? await sendEmail(admin.id, to, "Clear Now Now test email", text)
      : channel === "whatsapp"
        ? await sendWhatsApp(admin.id, to, { name: admin.full_name.split(" ")[0] || "there", update: text, link: SITE_URL })
        : await sendSms(admin.id, to, text);
  revalidatePath("/admin/system");
  if (r.status === "sent") return { ok: "Sent. Check it arrived." };
  if (r.status === "simulated") return { ok: "Not sent for real: this channel has no key yet, so it was only logged below." };
  return { error: `Failed: ${r.detail ?? "unknown error"}` };
}

/** Owner only, never on the live site: add the sample clients, files, payments and expenses to this database. */
export async function loadDemoAction(_: R, _fd: FormData): Promise<R> {
  void _fd;
  const a = await permOrError("system.view");
  if ("error" in a) return a;
  if (a.user.role !== "owner") return { error: "Only the owner can do this." };
  if (IS_PRODUCTION) return { error: "Demo data is never loaded on the live site." };
  const n = await loadDemoData();
  await audit(a.user, "demo.loaded", "system", "demo", { after: { rows: n } });
  revalidatePath("/admin", "layout");
  return { ok: n ? `Added ${n} demo records. Open the dashboard to see them.` : "The demo data is already here." };
}

/** Owner only, never on the live site: take out exactly the sample records, leaving real data alone. */
export async function removeDemoAction(_: R, _fd: FormData): Promise<R> {
  void _fd;
  const a = await permOrError("system.view");
  if ("error" in a) return a;
  if (a.user.role !== "owner") return { error: "Only the owner can do this." };
  if (IS_PRODUCTION) return { error: "Not on the live site." };
  const n = await removeDemoData();
  await audit(a.user, "demo.removed", "system", "demo", { after: { rows: n } });
  revalidatePath("/admin", "layout");
  return { ok: `Removed ${n} demo records.` };
}
