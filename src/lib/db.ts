import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_MODE, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "./config";
import type { TableName, Tables } from "./types";
import { seedData } from "./seed";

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
  update<T extends TableName>(t: T, where: Where<T>, patch: Partial<Row<T>>): Promise<void>;
  remove<T extends TableName>(t: T, where: Where<T>): Promise<void>;
}

/* ---------------- Supabase (production) ---------------- */

let sb: SupabaseClient | null = null;
/** Service-role client. Server only: every caller checks the user's rights first. */
export function serviceClient() {
  if (!sb) sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  return sb;
}

const supabaseDb: Db = {
  async list(t, opts = {}) {
    let q = serviceClient().from(t).select("*");
    for (const [k, v] of Object.entries(opts.where ?? {})) q = v === null ? q.is(k, null) : q.eq(k, v as never);
    if (opts.order) q = q.order(opts.order[0], { ascending: opts.order[1] === "asc" });
    if (opts.limit) q = q.limit(opts.limit);
    const { data, error } = await q;
    if (error) throw new Error(`${t}: ${error.message}`);
    return (data ?? []) as never;
  },
  async get(t, where) {
    const rows = await supabaseDb.list(t, { where, limit: 1 });
    return rows[0] ?? null;
  },
  async insert(t, row) {
    const { data, error } = await serviceClient().from(t).insert(row as never).select().single();
    if (error) throw new Error(`${t}: ${error.message}`);
    return data as never;
  },
  async update(t, where, patch) {
    let q = serviceClient().from(t).update(patch as never);
    for (const [k, v] of Object.entries(where)) q = q.eq(k, v as never);
    const { error } = await q;
    if (error) throw new Error(`${t}: ${error.message}`);
  },
  async remove(t, where) {
    let q = serviceClient().from(t).delete();
    for (const [k, v] of Object.entries(where)) q = q.eq(k, v as never);
    const { error } = await q;
    if (error) throw new Error(`${t}: ${error.message}`);
  },
};

/* ---------------- Demo mode (local JSON file) ---------------- */

export const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");
type Store = { [K in TableName]: Row<K>[] } & { users?: { id: string; email: string; hash: string }[] };

export function readStore(): Store {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    writeStore(seedData() as Store);
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}
export function writeStore(s: Store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(s, null, 1));
  fs.renameSync(tmp, DB_FILE);
}
const matches = (row: Record<string, unknown>, where: Record<string, unknown>) =>
  Object.entries(where).every(([k, v]) => row[k] === v);

const demoDb: Db = {
  async list(t, opts = {}) {
    let rows = (readStore()[t] ?? []) as Row<typeof t>[];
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
    return rows;
  },
  async get(t, where) {
    return (await demoDb.list(t, { where, limit: 1 }))[0] ?? null;
  },
  async insert(t, row) {
    const s = readStore() as unknown as Record<string, unknown[]>;
    s[t] = [...(s[t] ?? []), row];
    writeStore(s as unknown as Store);
    return row;
  },
  async update(t, where, patch) {
    const s = readStore() as unknown as Record<string, Record<string, unknown>[]>;
    s[t] = s[t].map((r) => (matches(r, where as never) ? { ...r, ...patch } : r));
    writeStore(s as unknown as Store);
  },
  async remove(t, where) {
    const s = readStore() as unknown as Record<string, Record<string, unknown>[]>;
    s[t] = s[t].filter((r) => !matches(r, where as never));
    writeStore(s as unknown as Store);
  },
};

export const db: Db = DEMO_MODE ? demoDb : supabaseDb;

export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
