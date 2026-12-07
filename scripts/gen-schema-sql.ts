// Writes deploy/schema.sql: the MySQL tables plus the starting rate tables.
// The portal creates all of this by itself on first start; this file is only for
// anyone who prefers to import it in phpMyAdmin.
import fs from "node:fs";
import { SCHEMA } from "../src/lib/schema";
import { seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "../src/lib/seed-rates";

const lit = (v: unknown) =>
  v === null || v === undefined ? "NULL" : typeof v === "boolean" ? (v ? "1" : "0") : typeof v === "number" ? String(v) : `'${String(v).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
const ins = (table: string, rows: object[]) => {
  const cols = Object.keys(rows[0]);
  return `INSERT IGNORE INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES\n${rows
    .map((r) => `  (${cols.map((c) => lit((r as Record<string, unknown>)[c])).join(", ")})`)
    .join(",\n")};\n`;
};
const sql = [
  "-- Clear Now Now portal: MySQL / MariaDB schema and starting rate tables.",
  "-- Rates are PLACEHOLDER figures from blueprint v1.1: replace them in Admin > Quote rate tables.\n",
  ...SCHEMA.map((s) => s + ";\n"),
  ins("rate_settings", seedSettings()),
  ins("freight_lanes", seedFreight()),
  ins("towing_zones", seedTowing()),
  ins("delivery_zones", seedDelivery()),
  ins("reference_values", seedRefs()),
].join("\n");
fs.writeFileSync("deploy/schema.sql", sql);
console.log("wrote deploy/schema.sql");
