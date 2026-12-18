// PostgreSQL connection (node-postgres pool + Drizzle ORM), shared by the storefront, the NestJS
// admin backend and the scripts. The pool is created on first use and reused across hot reloads
// and warm serverless invocations.
import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";

export const DATABASE_URL = process.env.DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/cards_ecommerce";

type Db = NodePgDatabase<typeof schema> & { $client: Pool };
const globalForDb = globalThis as unknown as { _db?: Db };

function createDb(): Db {
  const pool = new Pool({
    connectionString: DATABASE_URL,
    // Serverless functions each hold their own pool: keep it small and let idle clients go.
    max: Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL ? 3 : 10),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (e) => console.error("Postgres pool error", e));
  return drizzle({ client: pool, schema, casing: "snake_case" }) as Db;
}

/** The Drizzle database. Lazily connected, so importing this never opens a connection. */
export const db: Db = new Proxy({} as Db, {
  get(_, prop) {
    globalForDb._db ??= createDb();
    const value = Reflect.get(globalForDb._db, prop);
    return typeof value === "function" ? value.bind(globalForDb._db) : value;
  },
});

/** Close the pool (scripts call this before exiting). */
export async function closeDb() {
  const current = globalForDb._db;
  globalForDb._db = undefined;
  await current?.$client.end();
}

// ------------------------------------------------------------------ ids

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGACY_ID = /^[0-9a-f]{24}$/i;

export const isId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/**
 * Records migrated from MongoDB keep their identity: a 24-hex ObjectId becomes the UUID
 * 00000000-xxxx-xxxx-xxxx-xxxxxxxxxxxx (see scripts/migrate-from-mongo.ts). Ids saved before the
 * move (e.g. product ids in a shopper's cart) are converted the same way, so they keep working.
 */
export function normalizeId(v: string): string {
  if (LEGACY_ID.test(v)) {
    const h = v.toLowerCase();
    return `00000000-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}-${h.slice(12)}`;
  }
  return v.toLowerCase();
}

// ------------------------------------------------------------------ rows → DTOs

/** Rows use `id`; the DTOs the apps share (and the admin UI) use `_id`, as before. */
export function withId<T extends { id: string }>(row: T): Omit<T, "id"> & { _id: string } {
  const { id, ...rest } = row;
  return { _id: id, ...rest };
}

/** Plain JSON-safe copy (Dates become ISO strings), for passing rows to client components. */
export function serialize<T>(doc: unknown): T {
  return JSON.parse(JSON.stringify(doc)) as T;
}

/** withId + serialize for a list of rows. */
export const toDTOs = <T>(rows: { id: string }[]) => serialize<T>(rows.map(withId));
/** withId + serialize for one row (or null). */
export const toDTO = <T>(row: { id: string } | null | undefined) => (row ? serialize<T>(withId(row)) : null);

/** Escape % _ and \ for use in an ILIKE pattern. */
export const likeContains = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
