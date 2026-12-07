import "server-only";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { BASE_PATH, CLAMSCAN_PATH } from "./config";
import { decrypt, encrypt, sign, verifySig } from "./crypto";
import { uid } from "./db";
import { STORAGE_DIR } from "./config";

/**
 * Uploaded proof, receipts and client documents. Kept outside public_html, encrypted at rest
 * (AES-256-GCM), checked by content (not just name), virus-scanned when a scanner is installed,
 * and served only through short-lived signed links to people with the right to see them.
 */
export const UPLOAD_DIR = path.join(STORAGE_DIR, "uploads");
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
const EXT_OK = /\.(pdf|jpe?g|png|webp|heic|heif)$/i;
const run = promisify(execFile);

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

/** Refuses PDFs carrying scripts or auto-run actions, a common way to smuggle malware. */
function pdfLooksSafe(b: Buffer) {
  if (b.subarray(0, 4).toString() !== "%PDF") return true;
  const s = b.toString("latin1");
  return !/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction\s*<<[^>]*\/JS)\b/.test(s);
}

export function scannerStatus() {
  return CLAMSCAN_PATH && fs.existsSync(CLAMSCAN_PATH) ? { ok: true, detail: CLAMSCAN_PATH } : { ok: false, detail: "No virus scanner set (CLAMSCAN_PATH). Files are still type-checked and PDFs with scripts are refused." };
}

async function virusScan(bytes: Buffer) {
  if (!scannerStatus().ok) return;
  const tmp = path.join(os.tmpdir(), `cnn-scan-${uid()}`);
  fs.writeFileSync(tmp, bytes, { mode: 0o600 });
  try {
    await run(CLAMSCAN_PATH, ["--no-summary", tmp], { timeout: 60_000 });
  } catch (e) {
    const code = (e as { code?: number }).code;
    if (code === 1) throw new Error("This file failed the virus check and was not saved.");
    throw new Error("The virus check could not run. Please try again shortly.");
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

/** Save an uploaded file under shipments/<id>/... (encrypted) and return its storage path. */
export async function saveUpload(shipmentId: string, file: File): Promise<{ path: string; name: string }> {
  if (file.size > MAX_BYTES) throw new Error("Files must be 10 MB or smaller.");
  if (!ALLOWED.test(file.type) && !EXT_OK.test(file.name)) throw new Error("Upload a PDF or a photo (JPG, PNG, WEBP, HEIC).");
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!looksRight(bytes)) throw new Error("That file doesn't look like a PDF or photo. Please try another.");
  if (!pdfLooksSafe(bytes)) throw new Error("This PDF contains scripts or embedded files, which we don't accept. Print it to a new PDF and upload that.");
  await virusScan(bytes);
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
  const key = `shipments/${shipmentId.replace(/[^\w-]/g, "")}/${uid()}-${safe}`;
  const full = path.join(UPLOAD_DIR, key);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, encrypt(bytes), { mode: 0o600 });
  return { path: key, name: file.name.slice(0, 200) };
}

export function fullPath(key: string) {
  const full = path.join(UPLOAD_DIR, key);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) throw new Error("bad path");
  return full;
}
export function readUpload(key: string): Buffer | null {
  const full = fullPath(key);
  if (!fs.existsSync(full)) return null;
  return decrypt(fs.readFileSync(full));
}
/** Retention: removes the file itself; the database record stays with purged_at set. */
export function purgeUpload(key: string) {
  fs.rmSync(fullPath(key), { force: true });
}

/** A download link valid for `minutes` (default 30). Pages render fresh links on every load. */
export function fileHref(p: string | null | undefined, minutes = 30) {
  if (!p) return null;
  if (p.startsWith("quote/")) return `${BASE_PATH}/quote/${p.slice(6)}`;
  const exp = Math.floor(Date.now() / 1000) + minutes * 60;
  return `${BASE_PATH}/files/${p}?e=${exp}&s=${sign(`${p}|${exp}`)}`;
}
export function checkLink(p: string, e: string | null, s: string | null) {
  const exp = Number(e);
  if (!exp || !s || exp < Date.now() / 1000) return false;
  return verifySig(`${p}|${exp}`, s);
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
