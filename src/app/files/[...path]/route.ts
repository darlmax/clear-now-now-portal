import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { BASE_PATH } from "@/lib/config";
import { db } from "@/lib/db";
import { UPLOAD_DIR } from "@/lib/storage";

const TYPES: Record<string, string> = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".heic": "image/heic", ".heif": "image/heif" };

/** Serves uploaded proof and documents to the file's owner and to staff only. */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const key = parts.join("/");
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL(`${BASE_PATH}/login?next=/files/${key}`, req.url));

  if (parts[0] === "seed") {
    // Demo placeholder for seeded proof
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#F3F5F8"/><rect x="40" y="40" width="720" height="920" fill="#fff" stroke="#dde3ec"/><text x="400" y="460" font-family="sans-serif" font-size="34" font-weight="700" text-anchor="middle" fill="#0A1F3D">Sample proof</text><text x="400" y="510" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#4a5a72">${parts.slice(1).join("/").replace(/[<&>]/g, "")}</text></svg>`;
    return new NextResponse(svg, { headers: { "Content-Type": "image/svg+xml" } });
  }
  if (parts[0] !== "shipments" || parts.length < 3) return new NextResponse("Not found", { status: 404 });
  const ship = await db.get("shipments", { id: parts[1] });
  if (!ship || (user.role !== "admin" && ship.user_id !== user.id)) return new NextResponse("Not found", { status: 404 });

  const full = path.join(UPLOAD_DIR, key);
  if (!full.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(full)) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(fs.readFileSync(full), {
    headers: { "Content-Type": TYPES[path.extname(full).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": `inline; filename="${path.basename(full).replace(/[^\w.\-]/g, "_")}"` },
  });
}
