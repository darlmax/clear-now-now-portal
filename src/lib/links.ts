export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** Where a stored proof or receipt opens. Safe for client components. */
export function proofHref(p: string | null | undefined) {
  if (!p) return null;
  if (p.startsWith("quote/")) return `${BASE_PATH}/quote/${p.slice(6)}`;
  return `${BASE_PATH}/files/${p}`;
}
