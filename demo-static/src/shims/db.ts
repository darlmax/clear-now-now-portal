import type { TableName, Tables } from "@/lib/types";
import { seedData } from "@/lib/seed";

type Row<T extends TableName> = Tables[T];
type Where<T extends TableName> = Partial<Row<T>>;
type ListOpts<T extends TableName> = { where?: Where<T>; order?: [keyof Row<T> & string, "asc" | "desc"]; limit?: number };

export interface Db {
  list<T extends TableName>(t: T, opts?: ListOpts<T>): Promise<Row<T>[]>;
  get<T extends TableName>(t: T, where: Where<T>): Promise<Row<T> | null>;
  insert<T extends TableName>(t: T, row: Row<T>): Promise<Row<T>>;
  update<T extends TableName>(t: T, where: Where<T>, patch: Partial<Row<T>>): Promise<void>;
  remove<T extends TableName>(t: T, where: Where<T>): Promise<void>;
}

/* Demo data lives in this browser's localStorage. */
const KEY = "cnn_demo_db_v1";
type Store = { [K in TableName]: Row<K>[] } & { users?: { id: string; email: string; hash: string }[] };

let cache: Store | null = null;
export function readStore(): Store {
  if (cache) return cache;
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      cache = JSON.parse(raw);
      return cache!;
    } catch {
      /* fall through to reseed */
    }
  }
  cache = seedData() as unknown as Store;
  writeStore(cache);
  return cache;
}
export function writeStore(s: Store) {
  cache = s;
  localStorage.setItem(KEY, JSON.stringify(s));
}
export function resetStore() {
  cache = null;
  localStorage.removeItem(KEY);
  localStorage.removeItem("cnn_demo_files_v1");
}
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const matches = (row: Record<string, unknown>, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => row[k] === v);

export const db: Db = {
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
    return clone(rows);
  },
  async get(t, where) {
    return (await db.list(t, { where, limit: 1 }))[0] ?? null;
  },
  async insert(t, row) {
    const s = readStore() as unknown as Record<string, unknown[]>;
    s[t] = [...(s[t] ?? []), clone(row)];
    writeStore(s as unknown as Store);
    return row;
  },
  async update(t, where, patch) {
    const s = readStore() as unknown as Record<string, Record<string, unknown>[]>;
    s[t] = (s[t] ?? []).map((r) => (matches(r, where as never) ? { ...r, ...clone(patch) } : r));
    writeStore(s as unknown as Store);
  },
  async remove(t, where) {
    const s = readStore() as unknown as Record<string, Record<string, unknown>[]>;
    s[t] = (s[t] ?? []).filter((r) => !matches(r, where as never));
    writeStore(s as unknown as Store);
  },
};

export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const DATA_DIR = "";
export function serviceClient(): never {
  throw new Error("Not available in the demo");
}
