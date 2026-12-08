import path from "node:path";
import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { getUser } from "@/lib/auth";
import { BASE_PATH, staffMfaNeeded } from "@/lib/config";
import { db } from "@/lib/db";
import { can, isStaff } from "@/lib/roles";
import { SENSITIVE_KINDS } from "@/lib/stages";
import { checkLink, readUpload } from "@/lib/storage";

const TYPES: Record<string, string> = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".heic": "image/heic", ".heif": "image/heif" };
const notFound = () => new NextResponse("Not found", { status: 404 });

/**
 * Serves an uploaded file only when ALL of these hold:
 * the link is signed and not expired; the viewer is signed in; the viewer owns the file or is
 * staff; and for ID / tax documents, the staff role may open sensitive documents. Every opening
 * of a sensitive document is written to the audit log.
 */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const key = parts.join("/");
  const url = new URL(req.url);
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL(`${BASE_PATH}/login`, req.url));

  if (parts[0] === "seed") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#F3F5F8"/><rect x="40" y="40" width="720" height="920" fill="#fff" stroke="#dde3ec"/><text x="400" y="460" font-family="sans-serif" font-size="34" font-weight="700" text-anchor="middle" fill="#0A1F3D">Sample proof</text><text x="400" y="510" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#4a5a72">${parts.slice(1).join("/").replace(/[<&>]/g, "")}</text></svg>`;
    return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } });
  }
  if (!checkLink(key, url.searchParams.get("e"), url.searchParams.get("s")))
    return new NextResponse("This link has expired. Go back and open the file again.", { status: 410 });
  if (parts[0] !== "shipments" || parts.length < 3) return notFound();
  if (parts[1] === "expenses") {
    // Receipts for running costs: staff who see the profit and loss report or record costs only.
    if (!(can(user.role, "pnl.view") || can(user.role, "expenses.record"))) return notFound();
    const bytes = readUpload(key);
    if (!bytes) return notFound();
    return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  if (parts[1] === "rates") {
    // Evidence behind a rate change: staff who propose or approve rates only.
    if (!(can(user.role, "rates.propose") || can(user.role, "rates.approve"))) return notFound();
    const bytes = readUpload(key);
    if (!bytes) return notFound();
    return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  const ship = await db.get("shipments", { id: parts[1] });
  const staff = isStaff(user.role);
  if (!ship || (!staff && ship.user_id !== user.id)) return notFound();
  if (staff && !can(user.role, "shipments.view")) return notFound();
  if (staff && staffMfaNeeded(user.mfa_enabled, user.role) && !user.mfa_ok) return notFound();

  const doc = (await db.list("documents", { where: { shipment_id: ship.id } })).find((d) => d.path === key);
  const sensitive = !!doc && SENSITIVE_KINDS.has(doc.kind);
  if (sensitive && staff && !can(user.role, "docs.sensitive")) return new NextResponse("Your role can't open ID or tax documents.", { status: 403 });
  if (doc?.purged_at) return new NextResponse("This document was deleted under our retention policy.", { status: 410 });

  let bytes: Buffer | null;
  try {
    bytes = readUpload(key);
  } catch {
    return notFound();
  }
  if (!bytes) return notFound();
  if (sensitive || staff) await audit(user, sensitive ? "document.opened_sensitive" : "document.opened", "document", doc?.id ?? key, { shipmentId: ship.id, after: { kind: doc?.kind ?? "proof", name: doc?.name ?? path.basename(key) } });
  const name = path.basename(key).replace(/^[0-9a-f-]{36}-/, "").replace(/[^\w.\-]/g, "_");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; plugin-types application/pdf",
      "Content-Disposition": `${sensitive ? "attachment" : "inline"}; filename="${name}"`,
    },
  });
}
