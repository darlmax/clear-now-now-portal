// Writes supabase/seed.sql from the starting rate tables in src/lib/seed-rates.ts.
import fs from "node:fs";
import { seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "../src/lib/seed-rates";

const lit = (v: unknown) => (v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const ins = (table: string, rows: Record<string, unknown>[]) => {
  const cols = Object.keys(rows[0]);
  return `insert into public.${table} (${cols.join(", ")}) values\n${rows.map((r) => `  (${cols.map((c) => lit(r[c])).join(", ")})`).join(",\n")}\non conflict do nothing;\n`;
};
const sql = [
  "-- Starting rate tables. PLACEHOLDER figures from blueprint v1.1: replace with written rate cards.\n",
  ins("rate_settings", seedSettings()),
  ins("freight_lanes", seedFreight()),
  ins("towing_zones", seedTowing()),
  ins("delivery_zones", seedDelivery()),
  ins("reference_values", seedRefs()),
].join("\n");
fs.writeFileSync("supabase/seed.sql", sql);
console.log("wrote supabase/seed.sql");
