import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { STORAGE_DIR } from "./config";

/** Public homepage photos uploaded in Staff > Wording. Not encrypted: they are shown to everyone. */
export const SITE_DIR = path.join(STORAGE_DIR, "site");
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 4 * 1024 * 1024;

const sniff = (b: Buffer) =>
  b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "image/png" : b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" ? "image/webp" : "";

export async function saveSiteImage(file: File): Promise<{ name?: string; error?: string }> {
  if (!file || file.size === 0) return { error: "Choose a photo." };
  if (file.size > MAX) return { error: "Photos must be under 4 MB." };
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type) return { error: "Use a JPG, PNG or WebP photo." };
  await fs.mkdir(SITE_DIR, { recursive: true });
  const name = `${crypto.randomBytes(8).toString("hex")}.${IMAGE_TYPES[type]}`;
  await fs.writeFile(path.join(SITE_DIR, name), buf);
  return { name };
}

export async function readSiteImage(name: string) {
  if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(name)) return null;
  try {
    const buf = await fs.readFile(path.join(SITE_DIR, name));
    const ext = name.split(".").pop()!;
    return { buf, type: Object.keys(IMAGE_TYPES).find((t) => IMAGE_TYPES[t] === ext)! };
  } catch {
    return null;
  }
}
