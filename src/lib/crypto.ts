import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { FILE_ENCRYPTION_KEY, IS_PRODUCTION, STORAGE_DIR } from "./config";

/**
 * One 32-byte key encrypts uploaded files and staff MFA secrets (AES-256-GCM) and signs
 * expiring download links (HMAC). Production must set FILE_ENCRYPTION_KEY; a test site
 * without it keeps a generated key in storage/.keys (readable only by the app).
 */
const g = globalThis as unknown as { __cnnKey?: Buffer };
export function keyStatus(): { ok: boolean; detail: string } {
  if (/^[0-9a-f]{64}$/i.test(FILE_ENCRYPTION_KEY)) return { ok: true, detail: "FILE_ENCRYPTION_KEY is set" };
  if (FILE_ENCRYPTION_KEY) return { ok: false, detail: "FILE_ENCRYPTION_KEY must be 64 hex characters" };
  return IS_PRODUCTION ? { ok: false, detail: "Set FILE_ENCRYPTION_KEY (required in production)" } : { ok: true, detail: "Using a generated key in storage/.keys (set FILE_ENCRYPTION_KEY before going live)" };
}
export function masterKey(): Buffer {
  if (g.__cnnKey) return g.__cnnKey;
  if (/^[0-9a-f]{64}$/i.test(FILE_ENCRYPTION_KEY)) return (g.__cnnKey = Buffer.from(FILE_ENCRYPTION_KEY, "hex"));
  if (IS_PRODUCTION) throw new Error("FILE_ENCRYPTION_KEY is not set. Uploads are refused until it is.");
  const file = path.join(STORAGE_DIR, ".keys", "file.key");
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    fs.writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  }
  return (g.__cnnKey = Buffer.from(fs.readFileSync(file, "utf8").trim(), "hex"));
}

const MAGIC = Buffer.from("CNN1");
/** Encrypt bytes: "CNN1" + 12-byte IV + 16-byte tag + ciphertext. */
export function encrypt(plain: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", masterKey(), iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}
export function decrypt(blob: Buffer): Buffer {
  if (!blob.subarray(0, 4).equals(MAGIC)) return blob; // older unencrypted file
  const iv = blob.subarray(4, 16);
  const tag = blob.subarray(16, 32);
  const d = createDecipheriv("aes-256-gcm", masterKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(blob.subarray(32)), d.final()]);
}
export const encryptText = (s: string) => encrypt(Buffer.from(s, "utf8")).toString("base64");
export const decryptText = (s: string) => decrypt(Buffer.from(s, "base64")).toString("utf8");

export function sign(data: string) {
  return createHmac("sha256", masterKey()).update(data).digest("base64url").slice(0, 32);
}
export function verifySig(data: string, sig: string) {
  const want = sign(data);
  return sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}
