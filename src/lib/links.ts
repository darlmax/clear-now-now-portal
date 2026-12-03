/** Where a stored proof or receipt opens. Safe for client components. */
export function proofHref(p: string | null | undefined) {
  if (!p) return null;
  if (p.startsWith("quote/")) return `/quote/${p.slice(6)}`;
  return `/files/${p}`;
}
