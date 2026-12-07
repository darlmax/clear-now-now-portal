"use server";
import { revalidatePath } from "next/cache";
import { permOrError } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { sendEmail, sendSms, sendWhatsApp } from "@/lib/notify";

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
