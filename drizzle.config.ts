// Drizzle Kit: `npm run db:generate` compares src/db/schema.ts with the migrations in drizzle/ and
// writes a new SQL migration for any change. `npm run db:migrate` applies them.
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/cards_ecommerce" },
});
