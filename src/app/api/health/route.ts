import { NextResponse } from "next/server";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

/**
 * Deployment check: is the database configured and reachable? Never returns the connection
 * string or credentials, only whether it is set and the kind of error, so it's safe to leave public.
 */
export async function GET() {
  const uri = process.env.MONGODB_URI;
  const config = {
    mongodbUriSet: Boolean(uri),
    pointsToThisComputer: !uri || /127\.0\.0\.1|localhost/.test(uri),
    usesAtlas: Boolean(uri && uri.startsWith("mongodb+srv://")),
    includesDatabaseName: Boolean(uri && /\.net\/[^/?]+/.test(uri)),
  };

  let database: Record<string, unknown>;
  const conn = mongoose.createConnection(uri || "mongodb://127.0.0.1:27017/cards-ecommerce", {
    serverSelectionTimeoutMS: 8000,
  });
  try {
    await conn.asPromise();
    const db = conn.db!;
    const [products, settings] = await Promise.all([
      db.collection("products").estimatedDocumentCount(),
      db.collection("sitesettings").estimatedDocumentCount(),
    ]);
    database = { status: "connected", name: db.databaseName, products, settings };
  } catch (e) {
    const err = e as { name?: string; code?: unknown; codeName?: string; message?: string };
    const msg = String(err.message ?? "");
    let hint = "See the message above.";
    if (/bad auth|authentication failed/i.test(msg)) hint = "Wrong database username or password in MONGODB_URI.";
    else if (/ECONNREFUSED|127\.0\.0\.1|localhost/i.test(msg)) hint = "MONGODB_URI is missing: add it in Vercel → Settings → Environment Variables, then redeploy.";
    else if (/ENOTFOUND|querySrv/i.test(msg)) hint = "The cluster address in MONGODB_URI is wrong (check it was copied completely).";
    else if (/timed out|Server selection|whitelist|IP/i.test(msg)) hint = "Atlas is blocking the connection: Network Access must allow 0.0.0.0/0.";
    database = {
      status: "error",
      error: err.name,
      code: err.codeName ?? err.code,
      // Strip anything that looks like credentials from the message.
      message: msg.replace(/\/\/[^@\s]*@/g, "//***@").slice(0, 300),
      hint,
    };
  } finally {
    await conn.close().catch(() => undefined);
  }

  const ok = database.status === "connected";
  return NextResponse.json({ ok, config, database }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
