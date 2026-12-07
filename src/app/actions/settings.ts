"use server";
import { revalidatePath } from "next/cache";
import { audit, diff } from "@/lib/audit";
import { permOrError } from "@/lib/auth";
import { CONFIG_DEFAULTS, getConfig, setConfig, type ConfigShape } from "@/lib/settings";
import { saveSiteImage } from "@/lib/site-images";

type R = { error?: string; ok?: string } | undefined;
const EDITABLE: (keyof ConfigShape)[] = ["company", "insurance", "services", "port_times", "sailings", "consolidation_note", "policies", "stage_gates", "testimonials", "content", "homepage", "quote_text", "pages", "messages"];

/** Saves one block of business content (company details, policies, gates...). Old and new values go to the audit log. */
const WORDING: (keyof ConfigShape)[] = ["content", "homepage", "quote_text", "pages", "messages"];

export async function saveConfigAction<K extends keyof ConfigShape>(key: K, value: ConfigShape[K]): Promise<R> {
  const a = await permOrError(WORDING.includes(key) ? "content.edit" : "settings.edit");
  if ("error" in a) return a;
  if (!EDITABLE.includes(key)) return { error: "That setting can't be edited here." };
  const d = CONFIG_DEFAULTS[key];
  if (typeof d !== typeof value || Array.isArray(d) !== Array.isArray(value)) return { error: "That value has the wrong shape." };
  const before = await getConfig(key);
  const json = JSON.stringify(value);
  if (json.length > 60_000) return { error: "Too long." };
  const ch = typeof before === "object" && before && !Array.isArray(before) ? diff(before as Record<string, unknown>, value as Record<string, unknown>) : { before, after: value, changed: JSON.stringify(before) !== json };
  if (!ch.changed) return { ok: "No change." };
  await setConfig(key, value, a.user.id);
  await audit(a.user, "settings.changed", "app_config", key, { before: ch.before, after: ch.after });
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

/** Launch gate sign-off (report section 06): founder, licensed agent, finance and developer. */
export async function signOffAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("settings.edit");
  if ("error" in a) return a;
  const who = String(fd.get("who") ?? "");
  const name = String(fd.get("name") ?? "").trim().slice(0, 120);
  const cur = await getConfig("launch_signoff");
  if (!(who in cur)) return { error: "Unknown sign-off." };
  const next = { ...cur, [who]: name ? { name, at: new Date().toISOString() } : null };
  await setConfig("launch_signoff", next, a.user.id);
  await audit(a.user, "launch.signoff", "app_config", who, { before: cur[who], after: next[who] });
  revalidatePath("/admin/launch");
  return { ok: name ? "Signed." : "Sign-off removed." };
}

/** Homepage photo upload (Staff > Wording). Empty file with clear=1 goes back to the built-in illustration. */
export async function uploadSiteImageAction(_: R, fd: FormData): Promise<R> {
  const a = await permOrError("content.edit");
  if ("error" in a) return a;
  const slot = String(fd.get("slot") ?? "") as "hero" | "port" | "vessel" | "car";
  if (!["hero", "port", "vessel", "car"].includes(slot)) return { error: "Unknown photo." };
  let name = "";
  if (fd.get("clear") !== "1") {
    const r = await saveSiteImage(fd.get("file") as File);
    if (r.error) return { error: r.error };
    name = r.name!;
  }
  const cur = await getConfig("homepage");
  const next = { ...cur, images: { ...cur.images, [slot]: name } };
  await setConfig("homepage", next, a.user.id);
  await audit(a.user, "settings.changed", "app_config", `homepage.images.${slot}`, { before: cur.images?.[slot] ?? "", after: name });
  revalidatePath("/", "layout");
  return { ok: name ? "Photo saved. It now shows on the homepage." : "Photo removed." };
}
