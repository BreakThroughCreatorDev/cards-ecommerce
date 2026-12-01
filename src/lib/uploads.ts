// Uploaded file storage. Files get random names and are served through /api/files/[name].
//
// By default the bytes are stored in MongoDB (GridFS bucket "uploads"), so every app that shares
// the database (storefront, admin backend) sees the same files, and nothing is lost on hosts with
// a temporary filesystem (Render's free tier, containers). Set FILE_STORAGE=disk to keep files in
// the uploads/ folder instead. Reads always fall back to the folder, so older files keep working.
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import mongoose from "mongoose";
import { HttpError } from "./errors";
import { connectDB } from "./db";
import { UploadedFile } from "@/models";

// Resolved from the project root so every app reads and writes the same folder (the admin apps set
// STORE_ROOT to the project root).
export const UPLOAD_DIR = path.resolve(process.env.STORE_ROOT || process.cwd(), process.env.UPLOAD_DIR || "./uploads");
export const MAX_UPLOAD_BYTES = (Number(process.env.MAX_UPLOAD_MB) || 20) * 1024 * 1024;
const USE_DISK = process.env.FILE_STORAGE === "disk";
export const GRIDFS_BUCKET = "uploads";

const TYPES = {
  "application/pdf": { ext: "pdf", magic: [[0x25, 0x50, 0x44, 0x46]] },
  "image/png": { ext: "png", magic: [[0x89, 0x50, 0x4e, 0x47]] },
  "image/jpeg": { ext: "jpg", magic: [[0xff, 0xd8, 0xff]] },
  "image/webp": { ext: "webp", magic: [[0x52, 0x49, 0x46, 0x46]] },
} as const;
type Mime = keyof typeof TYPES;

export const DESIGN_MIME_TYPES: Mime[] = ["application/pdf", "image/png", "image/jpeg"];
export const IMAGE_MIME_TYPES: Mime[] = ["image/png", "image/jpeg", "image/webp"];

/** Stored names are always 32 hex chars + extension; anything else is rejected (no path traversal). */
const STORED_NAME = /^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/;

/** Detect the real type from the file's first bytes (never trust the browser's MIME). */
function sniff(buf: Buffer): Mime | null {
  for (const [mime, def] of Object.entries(TYPES) as [Mime, (typeof TYPES)[Mime]][]) {
    if (def.magic.some((sig) => sig.every((b, i) => buf[i] === b))) return mime;
  }
  return null;
}

// ---------------------------------------------------------------- GridFS helpers
async function bucket() {
  const conn = await connectDB();
  return new mongoose.mongo.GridFSBucket(conn.connection.db!, { bucketName: GRIDFS_BUCKET });
}

/** Store bytes in the database under the given name (used by saveFile and the migration script). */
export async function putInDatabase(storedName: string, buf: Buffer, contentType: string) {
  const b = await bucket();
  await new Promise<void>((resolve, reject) => {
    const stream = b.openUploadStream(storedName, { metadata: { contentType } });
    stream.on("finish", () => resolve());
    stream.on("error", reject);
    stream.end(buf);
  });
}

async function readFromDatabase(storedName: string): Promise<Buffer | null> {
  const b = await bucket();
  const [file] = await b.find({ filename: storedName }).limit(1).toArray();
  if (!file) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of b.openDownloadStream(file._id)) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function deleteFromDatabase(storedName: string) {
  const b = await bucket();
  for (const f of await b.find({ filename: storedName }).toArray()) await b.delete(f._id);
}

// ---------------------------------------------------------------- public API
export interface SaveOptions {
  kind: "design" | "attachment" | "product_image" | "content";
  allowed: Mime[];
  meta?: Record<string, unknown>;
}

export async function saveFile(file: File, opts: SaveOptions) {
  if (!file || typeof file.arrayBuffer !== "function") throw new HttpError(400, "No file provided");
  if (file.size === 0) throw new HttpError(400, "File is empty");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, `File too large (max ${MAX_UPLOAD_BYTES / 1024 / 1024} MB)`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniff(buf);
  if (!mime || !opts.allowed.includes(mime)) {
    const exts = opts.allowed.map((m) => TYPES[m].ext.toUpperCase()).join(", ");
    throw new HttpError(415, `Unsupported file type. Allowed: ${exts}`);
  }
  const storedName = `${crypto.randomBytes(16).toString("hex")}.${TYPES[mime].ext}`;
  if (USE_DISK) {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, storedName), buf);
  } else {
    await putInDatabase(storedName, buf, mime);
  }

  const originalName = (file.name || `upload.${TYPES[mime].ext}`).replace(/[^\w.\- ()]/g, "_").slice(0, 150);
  const doc = await UploadedFile.create({
    kind: opts.kind,
    originalName,
    storedName,
    mimeType: mime,
    size: buf.length,
    ...opts.meta,
  });
  return {
    fileId: String(doc._id),
    name: originalName,
    url: fileUrl(storedName),
    mimeType: mime,
    size: buf.length,
  };
}

export const fileUrl = (storedName: string) => `/api/files/${storedName}`;

export async function readStoredFile(storedName: string) {
  if (!STORED_NAME.test(storedName)) return null;
  try {
    const fromDb = USE_DISK ? null : await readFromDatabase(storedName);
    if (fromDb) return fromDb;
  } catch (e) {
    console.error("Reading upload from the database failed", e);
  }
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, storedName));
  } catch {
    return null;
  }
}

export async function deleteStoredFile(storedName: string) {
  if (!STORED_NAME.test(storedName)) return;
  await deleteFromDatabase(storedName).catch(() => undefined);
  await fs.unlink(path.join(UPLOAD_DIR, storedName)).catch(() => undefined);
}
