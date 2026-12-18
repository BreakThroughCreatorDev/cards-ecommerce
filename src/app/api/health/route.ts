import { NextResponse } from "next/server";
import { Client } from "pg";

export const dynamic = "force-dynamic";

/**
 * Deployment check: is the database configured and reachable? Never returns the connection
 * string or credentials, only whether it is set and the kind of error, so it's safe to leave public.
 */
export async function GET() {
  const url = process.env.DATABASE_URL;
  let host = "";
  try {
    host = url ? new URL(url).hostname : "";
  } catch {
    /* reported below as an invalid URL */
  }
  const config = {
    databaseUrlSet: Boolean(url),
    pointsToThisComputer: !url || /^(127\.0\.0\.1|localhost)$/.test(host),
    requiresSsl: Boolean(url && /sslmode=(require|verify-ca|verify-full)/.test(url)),
  };

  let database: Record<string, unknown>;
  const client = new Client({
    connectionString: url || "postgres://postgres:postgres@127.0.0.1:5432/cards_ecommerce",
    connectionTimeoutMillis: 8000,
  });
  try {
    await client.connect();
    const tables = await client.query<{ ok: boolean }>("select to_regclass('public.products') is not null as ok");
    if (!tables.rows[0].ok) {
      database = { status: "error", error: "NoTables", hint: "The database is empty: run `npm run db:migrate` with DATABASE_URL pointing to it." };
    } else {
      const { rows } = await client.query<{ name: string; products: number; settings: number }>(
        "select current_database() as name, (select count(*)::int from products) as products, (select count(*)::int from site_settings) as settings"
      );
      database = { status: "connected", ...rows[0] };
    }
  } catch (e) {
    const err = e as { name?: string; code?: unknown; message?: string };
    const msg = String(err.message ?? "");
    let hint = "See the message above.";
    if (err.code === "28P01" || /password authentication failed/i.test(msg)) hint = "Wrong database username or password in DATABASE_URL.";
    else if (err.code === "3D000") hint = "The database named in DATABASE_URL doesn't exist.";
    else if (/ECONNREFUSED|127\.0\.0\.1|localhost/i.test(msg)) hint = "DATABASE_URL is missing: add it in Vercel → Settings → Environment Variables, then redeploy.";
    else if (/ENOTFOUND|EAI_AGAIN/i.test(msg)) hint = "The host in DATABASE_URL is wrong (check it was copied completely).";
    else if (/SSL|TLS|no encryption|pg_hba/i.test(msg)) hint = "The server requires SSL: add ?sslmode=require to DATABASE_URL.";
    else if (/timeout/i.test(msg)) hint = "The database didn't answer in time: check the host, and that it accepts outside connections.";
    database = {
      status: "error",
      error: err.name,
      code: err.code,
      // Strip anything that looks like credentials from the message.
      message: msg.replace(/\/\/[^@\s]*@/g, "//***@").slice(0, 300),
      hint,
    };
  } finally {
    await client.end().catch(() => undefined);
  }

  const ok = database.status === "connected";
  return NextResponse.json({ ok, config, database }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
