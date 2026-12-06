import { uid } from "./db";

const FILES = "cnn_demo_files_v1";
const MAX_BYTES = 10 * 1024 * 1024;
const KEEP_BYTES = 1.5 * 1024 * 1024; // larger files are recorded by name only, to fit browser storage
const ALLOWED = /^(image\/(jpeg|png|webp|heic)|application\/pdf)$/;

type Saved = { name: string; type: string; data: string | null };
export function readFiles(): Record<string, Saved> {
  try {
    return JSON.parse(localStorage.getItem(FILES) || "{}");
  } catch {
    return {};
  }
}

const toDataUrl = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });

export async function saveUpload(shipmentId: string, file: File): Promise<{ path: string; name: string }> {
  if (file.size > MAX_BYTES) throw new Error("Files must be 10 MB or smaller.");
  if (!ALLOWED.test(file.type)) throw new Error("Upload a PDF or a photo (JPG, PNG, WEBP, HEIC).");
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const key = `shipments/${shipmentId}/${uid()}-${safe}`;
  const files = readFiles();
  let data: string | null = file.size <= KEEP_BYTES ? await toDataUrl(file) : null;
  files[key] = { name: file.name, type: file.type, data };
  try {
    localStorage.setItem(FILES, JSON.stringify(files));
  } catch {
    data = null;
    files[key] = { name: file.name, type: file.type, data };
    localStorage.setItem(FILES, JSON.stringify(files));
  }
  return { path: key, name: file.name };
}

export function fileHref(p: string | null) {
  return p ? `#/files/${p}` : null;
}
export const UPLOAD_DIR = "";
