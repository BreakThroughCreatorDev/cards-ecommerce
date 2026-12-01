/* Copies this project's MongoDB database to another server (e.g. a free MongoDB Atlas cluster)
 * so the hosted site starts with your current products, settings, content and uploads.
 *
 *   TARGET_MONGODB_URI="mongodb+srv://user:pass@cluster0.xxxx.mongodb.net/cards-ecommerce" npm run db:copy
 *
 * Source: SOURCE_MONGODB_URI, else MONGODB_URI from .env.local, else the local default.
 * Uploaded files still in the uploads/ folder are copied into the target's database storage
 * (GridFS), which is where the hosted apps read them from.
 * Collections that already have data in the target are skipped; add --force to replace them.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ quiet: true });

import fs from "fs";
import path from "path";
import mongoose from "mongoose";

const FORCE = process.argv.includes("--force");
const SOURCE = process.env.SOURCE_MONGODB_URI || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cards-ecommerce";
const TARGET = process.env.TARGET_MONGODB_URI;
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");
const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const hide = (u: string) => u.replace(/\/\/[^@]*@/, "//***@");

async function main() {
  if (!TARGET) throw new Error('Set TARGET_MONGODB_URI to the Atlas connection string (include the database name, e.g. ".../cards-ecommerce").');
  if (TARGET === SOURCE) throw new Error("Source and target are the same database.");
  const src = await mongoose.createConnection(SOURCE).asPromise();
  const dst = await mongoose.createConnection(TARGET).asPromise();
  console.log(`From ${hide(SOURCE)}\nTo   ${hide(TARGET)}\n`);

  const collections = (await src.db!.listCollections().toArray()).map((c) => c.name).filter((n) => !n.startsWith("system."));
  for (const name of collections.sort()) {
    const existing = await dst.db!.collection(name).estimatedDocumentCount();
    if (existing && !FORCE) {
      console.log(`- ${name}: target already has ${existing} document(s), skipped (use --force to replace)`);
      continue;
    }
    if (existing) await dst.db!.collection(name).drop();
    const docs = await src.db!.collection(name).find({}).toArray();
    for (let i = 0; i < docs.length; i += 500) await dst.db!.collection(name).insertMany(docs.slice(i, i + 500));
    console.log(`- ${name}: copied ${docs.length}`);
  }

  // Files that only exist in the uploads/ folder → GridFS in the target.
  const bucket = new mongoose.mongo.GridFSBucket(dst.db!, { bucketName: "uploads" });
  const records = await src.db!.collection("uploadedfiles").find({}).project<{ storedName: string }>({ storedName: 1 }).toArray();
  let moved = 0;
  for (const { storedName } of records) {
    const file = path.join(UPLOAD_DIR, storedName);
    if (!fs.existsSync(file)) continue;
    if (await bucket.find({ filename: storedName }).limit(1).hasNext()) continue;
    await new Promise<void>((resolve, reject) => {
      const up = bucket.openUploadStream(storedName, { metadata: { contentType: TYPES[storedName.split(".").pop()!] } });
      up.on("finish", () => resolve()).on("error", reject);
      up.end(fs.readFileSync(file));
    });
    moved++;
  }
  console.log(`- uploads/ folder: ${moved} file(s) copied into database storage`);

  await Promise.all([src.close(), dst.close()]);
  console.log("\nDone ✔");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
