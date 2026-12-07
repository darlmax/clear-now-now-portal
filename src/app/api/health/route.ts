import { NextResponse } from "next/server";
import { keyStatus } from "@/lib/crypto";
import { dbHealth } from "@/lib/db";
import { uploadsWritable } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** For uptime monitoring (e.g. UptimeRobot): 200 when the database and storage work, 503 otherwise. No secrets in the answer. */
export async function GET() {
  const [db] = await Promise.all([dbHealth()]);
  const storage = uploadsWritable();
  const key = keyStatus();
  const ok = db.ok && storage.ok && key.ok;
  return NextResponse.json({ ok, db: db.ok, storage: storage.ok, encryption: key.ok, at: new Date().toISOString() }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
