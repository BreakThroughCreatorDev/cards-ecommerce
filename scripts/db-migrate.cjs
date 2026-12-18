/* Creates or updates the database tables by applying the SQL migrations in drizzle/.
 * Safe to run any number of times: migrations already applied are skipped.
 *
 *   npm run db:migrate
 *
 * Uses DATABASE_URL from .env.local (or the environment, e.g. to set up the hosted database).
 * Plain JavaScript on purpose: it runs with `node` alone, so it also works on shared hosting
 * where tools like tsx/esbuild can't start.
 */
const path = require("path");
const { config } = require("dotenv");
config({ path: ".env.local", quiet: true });
config({ quiet: true });

const { Pool } = require("pg");
const { drizzle } = require("drizzle-orm/node-postgres");
const { migrate } = require("drizzle-orm/node-postgres/migrator");

const url = process.env.DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/cards_ecommerce";
if (!process.env.DATABASE_URL) {
  console.warn(`DATABASE_URL is not set (no .env.local in ${process.cwd()}?), so the local default is used.`);
}

async function main() {
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    console.log(`Migrating ${url.replace(/\/\/[^@]*@/, "//***@")}`);
    await migrate(drizzle({ client: pool }), { migrationsFolder: path.resolve(__dirname, "..", "drizzle") });
    console.log("Database is up to date ✔");
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  // Drizzle wraps database errors ("Failed query: …"); the reason is in `cause`.
  const cause = e && e.cause;
  console.error(cause instanceof Error ? `${cause.message}${cause.code ? ` (${cause.code})` : ""}` : e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
