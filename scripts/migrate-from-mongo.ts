/* One-time move of the store's data from MongoDB to PostgreSQL: products, categories, settings,
 * content, customers, orders, enquiries, admin accounts, traffic counters and uploaded files.
 *
 *   npm run db:migrate          (creates the tables first)
 *   npm run db:from-mongo       (copies the data)
 *
 * Source: SOURCE_MONGODB_URI, else MONGODB_URI (from .env.local). Target: DATABASE_URL.
 * Every MongoDB ObjectId becomes the UUID 00000000-xxxx-xxxx-xxxx-xxxxxxxxxxxx (normalizeId in
 * src/lib/db.ts), so links between records and ids saved in shoppers' carts keep working.
 * Uploaded files are copied from MongoDB's GridFS storage, or from the uploads/ folder.
 *
 * Everything is copied in one transaction: if anything fails, nothing is written. The target must
 * be empty; add --force to wipe its tables first.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { getTableColumns, getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { closeDb, DATABASE_URL, db, normalizeId } from "../src/lib/db";
import * as t from "../src/db/schema";

const FORCE = process.argv.includes("--force");
const SOURCE = process.env.SOURCE_MONGODB_URI || process.env.MONGODB_URI;
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");
const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const hide = (u: string) => u.replace(/\/\/[^@]*@/, "//***@");

type Doc = Record<string, unknown>;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** ObjectIds → UUID strings, everywhere in a document (arrays and nested objects included). */
function convert(v: unknown): unknown {
  if (v && typeof v === "object") {
    const bson = (v as { _bsontype?: string })._bsontype;
    if (bson === "ObjectId" || bson === "ObjectID") return normalizeId(String(v));
    if (v instanceof Date || Buffer.isBuffer(v)) return v;
    if (Array.isArray(v)) return v.map(convert);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, convert(x)]));
  }
  return v;
}

/**
 * A document → a row for `table`: `_id` becomes `id`, unknown fields are dropped, and missing
 * values (or nulls in required columns) are left out so the column default applies.
 */
function toRow(table: PgTable, doc: Doc): Doc {
  const cols = getTableColumns(table);
  const src = convert(doc) as Doc;
  if ("id" in cols && src._id !== undefined) src.id = src._id;
  const row: Doc = {};
  for (const [key, col] of Object.entries(cols)) {
    const v = src[key];
    if (v === undefined || (v === null && col.notNull)) continue;
    row[key] = v;
  }
  return row;
}

async function insertAll(tx: Tx, table: PgTable, rows: Doc[]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (let i = 0; i < rows.length; i += 200) await tx.insert(table).values(rows.slice(i, i + 200) as any);
}

async function main() {
  if (!SOURCE) throw new Error("Set MONGODB_URI (or SOURCE_MONGODB_URI) to the MongoDB database to copy from.");
  const mongo = await mongoose.createConnection(SOURCE).asPromise();
  try {
    await copy(mongo);
  } finally {
    await mongo.close();
  }
  console.log("\nDone ✔ Your data is now in PostgreSQL.");
}

async function copy(mongo: mongoose.Connection) {
  const mdb = mongo.db!;
  console.log(`From ${hide(SOURCE!)}\nTo   ${hide(DATABASE_URL)}\n`);
  const read = async (name: string) => (await mdb.collection(name).find({}).toArray()) as Doc[];

  const names = (Object.values(t) as unknown[])
    .filter((x): x is PgTable => is(x, PgTable))
    .map((table) => sql.identifier(getTableName(table)));

  // Read everything first (outside the transaction).
  const [categories, products, customers, orders, files, enquiries, admins, banners, testimonials, promotions, featured, faqs, pages, views, settings] =
    await Promise.all(
      ["categories", "products", "customers", "orders", "uploadedfiles", "enquiries", "adminusers", "banners", "testimonials", "promotions", "featureditems", "faqs", "pages", "pageviews", "sitesettings"].map(read)
    );
  const gridfs = new mongoose.mongo.GridFSBucket(mdb, { bucketName: "uploads" });

  await db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ n: number }>(
      sql`select (select count(*) from products)::int + (select count(*) from categories)::int + (select count(*) from orders)::int + (select count(*) from site_settings)::int as n`
    );
    if (rows[0].n > 0) {
      if (!FORCE) throw new Error("The PostgreSQL database already has data. Add --force to replace it.");
      await tx.execute(sql`truncate table ${sql.join(names, sql`, `)} cascade`);
      console.log("- emptied the target tables (--force)");
    }

    // Categories: parents before children.
    const catRows = categories.map((d) => toRow(t.categories, d));
    const done = new Set<string>();
    let pending = catRows;
    while (pending.length) {
      const ready = pending.filter((c) => !c.parent || done.has(c.parent as string));
      if (!ready.length) {
        console.warn(`  ! ${pending.length} categor(ies) have a missing parent and were moved to the top level`);
        ready.push(...pending.map((c) => ({ ...c, parent: null })));
      }
      await insertAll(tx, t.categories, ready);
      ready.forEach((c) => done.add(c.id as string));
      pending = pending.filter((c) => !done.has(c.id as string));
    }
    console.log(`- categories: ${catRows.length}`);

    const productRows = products.map((d) => toRow(t.products, d));
    const keptProducts = productRows.filter((p) => done.has(p.category as string));
    if (keptProducts.length < productRows.length) {
      console.warn(`  ! skipped ${productRows.length - keptProducts.length} product(s) whose category no longer exists: ${productRows.filter((p) => !done.has(p.category as string)).map((p) => p.slug).join(", ")}`);
    }
    await insertAll(tx, t.products, keptProducts);
    const productIds = new Set(keptProducts.map((p) => p.id as string));
    console.log(`- products: ${keptProducts.length}`);

    const customerRows = customers.map((d) => toRow(t.customers, { ...d, email: String(d.email ?? "").toLowerCase() }));
    const customerIds = new Set(customerRows.map((c) => c.id as string));
    // An order whose customer record is gone gets one rebuilt from the order's contact details.
    for (const o of orders) {
      const id = convert(o.customer) as string;
      if (id && !customerIds.has(id)) {
        const c = (o.contact ?? {}) as Doc;
        customerRows.push(toRow(t.customers, { _id: o.customer, name: c.name || "Customer", email: String(c.email ?? "").toLowerCase(), phone: c.phone ?? "", phoneKey: String(c.phone ?? "").replace(/\D/g, ""), company: c.company ?? "", orderCount: 1, lastOrderAt: o.createdAt, createdAt: o.createdAt }));
        customerIds.add(id);
      }
    }
    await insertAll(tx, t.customers, customerRows);
    console.log(`- customers: ${customerRows.length}`);

    const orderRows = orders.filter((o) => o.customer).map((d) => toRow(t.orders, d));
    await insertAll(tx, t.orders, orderRows);
    const orderIds = new Set(orderRows.map((o) => o.id as string));
    console.log(`- orders: ${orderRows.length}`);

    const fileRows = files.map((d) => {
      const r = toRow(t.uploadedFiles, d);
      if (r.product && !productIds.has(r.product as string)) r.product = null;
      if (r.order && !orderIds.has(r.order as string)) r.order = null;
      return r;
    });
    await insertAll(tx, t.uploadedFiles, fileRows);
    console.log(`- uploaded file records: ${fileRows.length}`);

    // File bytes: GridFS first, then the uploads/ folder.
    let fromDb = 0;
    let fromDisk = 0;
    const missing: string[] = [];
    for (const f of fileRows) {
      const storedName = f.storedName as string;
      let data: Buffer | null = null;
      const [g] = await gridfs.find({ filename: storedName }).limit(1).toArray();
      if (g) {
        const chunks: Buffer[] = [];
        for await (const chunk of gridfs.openDownloadStream(g._id)) chunks.push(chunk as Buffer);
        data = Buffer.concat(chunks);
        fromDb++;
      } else if (fs.existsSync(path.join(UPLOAD_DIR, storedName))) {
        data = fs.readFileSync(path.join(UPLOAD_DIR, storedName));
        fromDisk++;
      }
      if (!data) {
        missing.push(storedName);
        continue;
      }
      const contentType = (f.mimeType as string) || TYPES[storedName.split(".").pop()!] || "application/octet-stream";
      await tx.insert(t.fileBlobs).values({ storedName, contentType, data });
    }
    console.log(`- file contents: ${fromDb} from MongoDB, ${fromDisk} from the uploads/ folder`);
    if (missing.length) console.warn(`  ! ${missing.length} file(s) had no stored contents: ${missing.slice(0, 10).join(", ")}`);

    await insertAll(tx, t.enquiries, enquiries.map((d) => toRow(t.enquiries, d)));
    console.log(`- enquiries: ${enquiries.length}`);
    await insertAll(tx, t.adminUsers, admins.map((d) => toRow(t.adminUsers, { ...d, email: String(d.email ?? "").toLowerCase() })));
    console.log(`- admin accounts: ${admins.length}`);

    for (const [label, table, docs] of [
      ["banners", t.banners, banners],
      ["testimonials", t.testimonials, testimonials],
      ["promotions", t.promotions, promotions],
      ["faqs", t.faqs, faqs],
      ["pages", t.pages, pages],
    ] as const) {
      await insertAll(tx, table, docs.map((d) => toRow(table, d)));
      console.log(`- ${label}: ${docs.length}`);
    }

    const tiles = featured.map((d) => {
      const r = toRow(t.featuredItems, d);
      if (r.product && !productIds.has(r.product as string)) r.product = null;
      return r;
    });
    await insertAll(tx, t.featuredItems, tiles);
    console.log(`- featured strip tiles: ${tiles.length}`);

    // Page views: merge any duplicate day+path counters.
    const byKey = new Map<string, { day: string; path: string; views: number }>();
    for (const v of views) {
      const k = `${v.day}|${v.path}`;
      const prev = byKey.get(k);
      byKey.set(k, { day: String(v.day), path: String(v.path), views: (prev?.views ?? 0) + (Number(v.views) || 0) });
    }
    await insertAll(tx, t.pageViews, [...byKey.values()]);
    console.log(`- page view counters: ${byKey.size}`);

    for (const s of settings) {
      const { _id, __v, key, createdAt, updatedAt, ...data } = convert(s) as Doc;
      void _id;
      void __v;
      await tx.insert(t.siteSettings).values({
        key: (key as string) || "main",
        data,
        ...(createdAt ? { createdAt: createdAt as Date } : {}),
        ...(updatedAt ? { updatedAt: updatedAt as Date } : {}),
      });
    }
    console.log(`- site settings: ${settings.length}`);
  });

}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(closeDb);
