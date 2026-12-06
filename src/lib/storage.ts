import "server-only";
import fs from "node:fs";
import path from "node:path";
import { STORAGE_DIR } from "./config";
import { uid } from "./db";

/** Uploaded proof, receipts and client documents. Kept outside public_html; /files checks rights before serving. */
export const UPLOAD_DIR = path.join(STORAGE_DIR, "uploads");
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
const EXT_OK = /\.(pdf|jpe?g|png|webp|heic|heif)$/i;

/** Checks the first bytes so a renamed file can't pose as a PDF or photo. */
function looksRight(b: Buffer) {
  const hex = b.subarray(0, 12).toString("hex");
  return (
    b.subarray(0, 4).toString() === "%PDF" ||
    hex.startsWith("ffd8ff") || // JPEG
    hex.startsWith("89504e47") || // PNG
    (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") ||
    b.subarray(4, 8).toString() === "ftyp" // HEIC / HEIF
  );
}

/** Save an uploaded file under shipments/<id>/... and return its storage path. */
export async function saveUpload(shipmentId: string, file: File): Promise<{ path: string; name: string }> {
  if (file.size > MAX_BYTES) throw new Error("Files must be 10 MB or smaller.");
  if (!ALLOWED.test(file.type) && !EXT_OK.test(file.name)) throw new Error("Upload a PDF or a photo (JPG, PNG, WEBP, HEIC).");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!looksRight(bytes)) throw new Error("That file doesn't look like a PDF or photo. Please try another.");
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
  const key = `shipments/${shipmentId.replace(/[^\w-]/g, "")}/${uid()}-${safe}`;
  const full = path.join(UPLOAD_DIR, key);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, bytes);
  return { path: key, name: file.name.slice(0, 200) };
}

export function uploadsWritable(): { ok: boolean; detail: string } {
  try {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const probe = path.join(UPLOAD_DIR, ".write-test");
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return { ok: true, detail: UPLOAD_DIR };
  } catch (e) {
    return { ok: false, detail: `${UPLOAD_DIR}: ${(e as Error).message}` };
  }
}
