import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DEMO_MODE } from "./config";
import { DATA_DIR, serviceClient, uid } from "./db";

const BUCKET = "files";
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /^(image\/(jpeg|png|webp|heic)|application\/pdf)$/;

/** Save an uploaded file under shipments/<id>/... and return its storage path. */
export async function saveUpload(shipmentId: string, file: File): Promise<{ path: string; name: string }> {
  if (file.size > MAX_BYTES) throw new Error("Files must be 10 MB or smaller.");
  if (!ALLOWED.test(file.type)) throw new Error("Upload a PDF or a photo (JPG, PNG, WEBP, HEIC).");
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const key = `shipments/${shipmentId}/${uid()}-${safe}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (DEMO_MODE) {
    const full = path.join(UPLOAD_DIR, key);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, bytes);
  } else {
    const { error } = await serviceClient().storage.from(BUCKET).upload(key, bytes, { contentType: file.type });
    if (error) throw new Error(error.message);
  }
  return { path: key, name: file.name };
}

/** A link the signed-in user can open. Access is checked by /files before serving. */
export function fileHref(p: string | null) {
  return p ? `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/files/${p}` : null;
}

export async function signedUrl(p: string) {
  const { data, error } = await serviceClient().storage.from(BUCKET).createSignedUrl(p, 60 * 10);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
