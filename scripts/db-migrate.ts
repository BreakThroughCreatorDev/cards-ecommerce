/* Creates or updates the database tables by applying the SQL migrations in drizzle/.
 * Safe to run any number of times: migrations already applied are skipped.
 *
 *   npm run db:migrate
 *
 * Uses DATABASE_URL from .env.local (or the environment, e.g. to set up the hosted database).
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import path from "path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDb, DATABASE_URL, db } from "../src/lib/db";

async function main() {
  console.log(`Migrating ${DATABASE_URL.replace(/\/\/[^@]*@/, "//***@")}`);
  await migrate(db, { migrationsFolder: path.resolve(__dirname, "..", "drizzle") });
  console.log("Database is up to date ✔");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(closeDb);
