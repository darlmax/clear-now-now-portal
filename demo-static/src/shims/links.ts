export const BASE_PATH = "";

/** Where a stored proof or receipt opens, as a hash route so it works from any folder. */
export function proofHref(p: string | null | undefined) {
  if (!p) return null;
  if (p.startsWith("quote/")) return `#/quote/${p.slice(6)}`;
  return `#/files/${p}`;
}
