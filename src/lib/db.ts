import "server-only";
import fs from "node:fs";
import path from "node:path";
import mysql, { type Pool } from "mysql2/promise";
import { ADMIN_EMAIL, ADMIN_PASSWORD, DB_MODE, IS_PRODUCTION, MYSQL, SEED_DEMO_DATA, STORAGE_DIR } from "./config";
import { hashPassword } from "./password";
import { migrateData } from "./migrate";
import { BOOL_COLS, DEFAULTS, JSON_COLS, PK, SCHEMA, TABLE_DEFS } from "./schema";
import { seedData } from "./seed";
import { seedDelivery, seedFreight, seedRefs, seedSettings, seedTowing } from "./seed-rates";
import type { TableName, Tables } from "./types";

type Row<T extends TableName> = Tables[T];
type Where<T extends TableName> = Partial<Row<T>>;
type ListOpts<T extends TableName> = {
  where?: Where<T>;
  order?: [keyof Row<T> & string, "asc" | "desc"];
  limit?: number;
};

export interface Db {
  list<T extends TableName>(t: T, opts?: ListOpts<T>): Promise<Row<T>[]>;
  get<T extends TableName>(t: T, where: Where<T>): Promise<Row<T> | null>;
  insert<T extends TableName>(t: T, row: Row<T>): Promise<Row<T>>;
  /** Returns how many rows changed, so callers can make "only if still due" updates safely. */
  update<T extends TableName>(t: T, where: Where<T>, patch: Partial<Row<T>>): Promise<number>;
  remove<T extends TableName>(t: T, where: Where<T>): Promise<void>;
}

export const TABLES = Object.keys(TABLE_DEFS) as TableName[];

/** Financial and audit history: nothing in the portal may delete these rows. */
const NO_DELETE = new Set<string>(["audit_log", "payments", "refunds", "payment_events", "approvals", "cost_actuals", "fx_rates", "stage_events", "expenses"]);

/* ---------------- MySQL / MariaDB (the host's database) ---------------- */

const g = globalThis as unknown as { __cnnPool?: Pool; __cnnReady?: Promise<void> | null };
export function pool() {
  if (!g.__cnnPool) {
    g.__cnnPool = mysql.createPool({
      ...MYSQL,
      connectionLimit: 5,
      decimalNumbers: true,
      charset: "utf8mb4",
      waitForConnections: true,
      enableKeepAlive: true,
    });
  }
  return g.__cnnPool;
}

const q = (id: string) => "`" + id.replace(/`/g, "") + "`";

function encode(t: string, col: string, v: unknown) {
  if (v === undefined) return null;
  if (JSON_COLS[t]?.includes(col)) return v === null ? null : JSON.stringify(v);
  if (typeof v === "boolean") return v ? 1 : 0;
  return v;
}
function decode<T>(t: string, r: Record<string, unknown>): T {
  for (const [k, v] of Object.entries(DEFAULTS[t] ?? {})) if (r[k] === undefined || (r[k] === null && v !== null)) r[k] = v;
  for (const c of JSON_COLS[t] ?? []) if (typeof r[c] === "string") r[c] = JSON.parse(r[c] as string);
  for (const c of BOOL_COLS[t] ?? []) r[c] = Boolean(r[c]);
  return r as T;
}
function whereSql(t: string, where: Record<string, unknown> = {}) {
  const parts: string[] = [];
  const vals: unknown[] = [];
  for (const [k, v] of Object.entries(where)) {
    if (v === null) parts.push(`${q(k)} IS NULL`);
    else {
      parts.push(`${q(k)} = ?`);
      vals.push(encode(t, k, v));
    }
  }
  return { sql: parts.length ? ` WHERE ${parts.join(" AND ")}` : "", vals };
}

const mysqlDb: Db = {
  async list(t, opts = {}) {
    const w = whereSql(t, opts.where as never);
    let sql = `SELECT * FROM ${q(t)}${w.sql}`;
    if (opts.order) sql += ` ORDER BY ${q(opts.order[0])} ${opts.order[1] === "asc" ? "ASC" : "DESC"}`;
    if (opts.limit) sql += ` LIMIT ${Math.floor(opts.limit)}`;
    const [rows] = await pool().query(sql, w.vals);
    return (rows as Record<string, unknown>[]).map((r) => decode(t, r));
  },
  async get(t, where) {
    return (await mysqlDb.list(t, { where, limit: 1 }))[0] ?? null;
  },
  async insert(t, row) {
    const cols = Object.keys(row);
    const vals = cols.map((c) => encode(t, c, (row as Record<string, unknown>)[c]));
    await pool().query(`INSERT INTO ${q(t)} (${cols.map(q).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`, vals);
    return row;
  },
  async update(t, where, patch) {
    const cols = Object.keys(patch).filter((c) => (patch as Record<string, unknown>)[c] !== undefined);
    if (!cols.length) return 0;
    const w = whereSql(t, where as never);
    const vals = cols.map((c) => encode(t, c, (patch as Record<string, unknown>)[c]));
    const [res] = await pool().query(`UPDATE ${q(t)} SET ${cols.map((c) => `${q(c)} = ?`).join(", ")}${w.sql}`, [...vals, ...w.vals]);
    return Number((res as { affectedRows?: number }).affectedRows ?? 0);
  },
  async remove(t, where) {
    if (NO_DELETE.has(t)) throw new Error(`${t} is permanent history and can't be deleted`);
    const w = whereSql(t, where as never);
    if (!w.sql) throw new Error("Refusing to delete a whole table");
    await pool().query(`DELETE FROM ${q(t)}${w.sql}`, w.vals);
  },
};

/* ---------------- File mode (no database configured) ---------------- */

export const DATA_FILE = path.join(STORAGE_DIR, "data.json");
type Store = { [K in TableName]: Row<K>[] };

function readStore(): Store {
  if (!fs.existsSync(DATA_FILE)) return Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Store;
  const s = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  for (const t of TABLES) s[t] ??= [];
  return s;
}
function writeStore(s: Store) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
  const tmp = DATA_FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(s));
  fs.renameSync(tmp, DATA_FILE);
}
const matches = (row: Record<string, unknown>, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => (row[k] ?? null) === v);

const fileDb: Db = {
  async list(t, opts = {}) {
    let rows = (readStore()[t] as Record<string, unknown>[]).map((r) => decode(t, { ...r })) as Row<typeof t>[];
    if (opts.where) rows = rows.filter((r) => matches(r as never, opts.where as never));
    if (opts.order) {
      const [k, dir] = opts.order;
      rows = [...rows].sort((a, b) => {
        const x = (a as never)[k] as never as string | number;
        const y = (b as never)[k] as never as string | number;
        return (x < y ? -1 : x > y ? 1 : 0) * (dir === "asc" ? 1 : -1);
      });
    }
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return structuredClone(rows);
  },
  async get(t, where) {
    return (await fileDb.list(t, { where, limit: 1 }))[0] ?? null;
  },
  async insert(t, row) {
    const s = readStore() as unknown as Record<string, unknown[]>;
    s[t].push(row);
    writeStore(s as unknown as Store);
    return row;
  },
  async update(t, where, patch) {
    const s = readStore() as unknown as Record<string, Record<string, unknown>[]>;
    let n = 0;
    s[t] = s[t].map((r) => (matches(decode(t, { ...r }), where as never) ? (n++, { ...r, ...patch }) : r));
    writeStore(s as unknown as Store);
    return n;
  },
  async remove(t, where) {
    if (NO_DELETE.has(t)) throw new Error(`${t} is permanent history and can't be deleted`);
    const s = readStore() as unknown as Record<string, Record<string, unknown>[]>;
    s[t] = s[t].filter((r) => !matches(decode(t, { ...r }), where as never));
    writeStore(s as unknown as Store);
  },
};

const raw: Db = DB_MODE === "mysql" ? mysqlDb : fileDb;

/* ---------------- First start: tables, rates, first admin ---------------- */

export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();

/** Adds columns that a newer version introduced to tables created by an older one. */
async function addMissingColumns() {
  const [rows] = await pool().query("SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()");
  const have = new Set((rows as { t: string; c: string }[]).map((r) => `${r.t}.${r.c}`));
  for (const [t, d] of Object.entries(TABLE_DEFS)) {
    let prev = PK[t] ?? "id";
    for (const [c, type] of d.cols) {
      if (!have.has(`${t}.${c}`)) await pool().query(`ALTER TABLE ${q(t)} ADD COLUMN ${q(c)} ${type} AFTER ${q(prev)}`);
      prev = c;
    }
  }
}

async function bootstrap() {
  if (DB_MODE === "mysql") {
    for (const sql of SCHEMA) await pool().query(sql);
    await addMissingColumns();
  }

  // Rate tables: fill any that are empty, and add any new setting keys from a later version.
  const fill = async <T extends TableName>(t: T, rows: Row<T>[]) => {
    if ((await raw.list(t, { limit: 1 })).length === 0) for (const r of rows) await raw.insert(t, r);
  };
  const demoRemoved = Boolean(await raw.get("app_config", { key: "demo_removed" }));
  const demo = SEED_DEMO_DATA && !IS_PRODUCTION && !demoRemoved && (await raw.list("shipments", { limit: 1 })).length === 0 && !(await raw.get("profiles", { id: "user-ada" }));
  if (demo) {
    const d = seedData();
    for (const t of TABLES)
      if (!["rate_settings", "freight_lanes", "towing_zones", "delivery_zones", "reference_values", "app_config"].includes(t))
        for (const r of d[t] ?? []) await raw.insert(t, r as never);
  }
  const existing = new Set((await raw.list("rate_settings")).map((s) => s.key));
  for (const s of seedSettings()) if (!existing.has(s.key)) await raw.insert("rate_settings", s);
  await fill("freight_lanes", seedFreight());
  await fill("towing_zones", seedTowing());
  await fill("delivery_zones", seedDelivery());
  await fill("reference_values", seedRefs());
  await migrateData(raw, { seededNow: Boolean(demo) });
  // SEED_DEMO_DATA on an existing staging database: top up the sample history once if it is missing.
  if (SEED_DEMO_DATA && !IS_PRODUCTION && !demo && !demoRemoved && !(await raw.get("shipments", { id: "demo-01" }))) {
    await insertDemoRows().catch(() => undefined);
  }

  // First staff account from ADMIN_EMAIL / ADMIN_PASSWORD.
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const cred = await raw.get("credentials", { email: ADMIN_EMAIL });
    if (!cred) {
      const id = uid();
      await raw.insert("credentials", { id, email: ADMIN_EMAIL, hash: hashPassword(ADMIN_PASSWORD), mfa_secret: null, mfa_enabled: false, disabled: false, created_at: nowIso() });
      await raw.insert("profiles", {
        id,
        email: ADMIN_EMAIL,
        full_name: "Clear Now Now owner",
        phone: "",
        role: "owner",
        account_type: "individual",
        whatsapp_opt_in: false,
        active: true,
        email_verified_at: nowIso(),
        created_at: nowIso(),
      });
    } else {
      // ADMIN_EMAIL is the founder's break-glass owner account: it is always an active owner.
      const p = await raw.get("profiles", { id: cred.id });
      if (p && (p.role !== "owner" || !p.active)) await raw.update("profiles", { id: cred.id }, { role: "owner", active: true });
      if (cred.disabled) await raw.update("credentials", { id: cred.id }, { disabled: false });
    }
  }
}

const SEEDED_ELSEWHERE = ["rate_settings", "freight_lanes", "towing_zones", "delivery_zones", "reference_values", "app_config"];

/**
 * Adds the sample clients, files, payments and expenses to a database that already has data, skipping
 * anything already there. Never on the live site. Returns how many rows were added.
 */
export async function loadDemoData(): Promise<number> {
  if (IS_PRODUCTION) throw new Error("Demo data is never loaded on the live site.");
  await ensureReady();
  if (await raw.get("app_config", { key: "demo_removed" })) await raw.remove("app_config", { key: "demo_removed" });
  return insertDemoRows();
}

async function insertDemoRows(): Promise<number> {
  const d = seedData();
  let n = 0;
  for (const t of TABLES) {
    if (SEEDED_ELSEWHERE.includes(t)) continue;
    for (const r of (d[t] ?? []) as Record<string, unknown>[]) {
      const key = PK[t] ?? "id";
      if (await raw.get(t, { [key]: r[key] } as never)) continue;
      if ((t === "credentials" || t === "profiles") && r.email && (await raw.get(t, { email: r.email } as never))) continue;
      await raw.insert(t, r as never);
      n++;
    }
  }
  return n;
}

/** Takes out exactly the rows the sample data added (by their fixed ids). Never on the live site. */
export async function removeDemoData(): Promise<number> {
  if (IS_PRODUCTION) throw new Error("Not on the live site.");
  await ensureReady();
  const d = seedData();
  let n = 0;
  for (const t of [...TABLES].reverse()) {
    if (SEEDED_ELSEWHERE.includes(t)) continue;
    const key = PK[t] ?? "id";
    const ids = ((d[t] ?? []) as Record<string, unknown>[]).map((r) => r[key]).filter((v): v is string => typeof v === "string");
    if (!ids.length) continue;
    if (DB_MODE === "mysql") {
      const [res] = await pool().query(`DELETE FROM ${q(t)} WHERE ${q(key)} IN (?)`, [ids]);
      n += (res as { affectedRows?: number }).affectedRows ?? 0;
    } else {
      const st = readStore() as unknown as Record<string, Record<string, unknown>[]>;
      const before = st[t].length;
      st[t] = st[t].filter((r) => !ids.includes(r[key] as string));
      n += before - st[t].length;
      writeStore(st as unknown as Store);
    }
  }
  if (!(await raw.get("app_config", { key: "demo_removed" })))
    await raw.insert("app_config", { key: "demo_removed", value: true, updated_by: null, updated_at: nowIso() } as never);
  return n;
}

export function ensureReady() {
  if (!g.__cnnReady) {
    g.__cnnReady = bootstrap().catch((e) => {
      g.__cnnReady = null;
      throw e;
    });
  }
  return g.__cnnReady;
}

export const db: Db = {
  list: async (t, o) => (await ensureReady(), raw.list(t, o)),
  get: async (t, w) => (await ensureReady(), raw.get(t, w)),
  insert: async (t, r) => (await ensureReady(), raw.insert(t, r)),
  update: async (t, w, p) => (await ensureReady(), raw.update(t, w, p)),
  remove: async (t, w) => (await ensureReady(), raw.remove(t, w)),
};

/** For the system page: can we reach the database? */
export async function dbHealth(): Promise<{ ok: boolean; detail: string }> {
  try {
    await ensureReady();
    if (DB_MODE === "mysql") {
      const [rows] = await pool().query("SELECT VERSION() AS v");
      return { ok: true, detail: `MySQL ${(rows as { v: string }[])[0].v}, database "${MYSQL.database}"` };
    }
    return { ok: true, detail: `Local file ${DATA_FILE}` };
  } catch (e) {
    return { ok: false, detail: (e as Error).message };
  }
}
