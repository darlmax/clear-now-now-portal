import { analytics } from "@/lib/analytics";
import { audit } from "@/lib/audit";
import { staffForRoute } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";

/** One row per file booked in the chosen period, for analysis in a spreadsheet. */
export async function GET(req: Request) {
  const u = await staffForRoute("analytics.export");
  if (!u) return new Response("Not allowed", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { rows } = await analytics(sp);
  await audit(u, "analytics.exported", "analytics", "files", { after: { files: rows.length, filter: sp } });
  const head = rows.length ? Object.keys(rows[0]) : ["ref"];
  const data: (string | number | null)[][] = [head, ...rows.map((r) => head.map((h) => (r as Record<string, string | number>)[h]))];
  return csvResponse(`clear-now-now-analytics-${new Date().toISOString().slice(0, 10)}.csv`, data);
}
