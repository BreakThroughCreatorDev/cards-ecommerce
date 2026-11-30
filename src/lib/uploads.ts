// File storage on local disk. Files are stored outside /public under random names and
// served through /api/files/[name], so the folder can be swapped for S3 etc. later by
// replacing saveFile/readFile only.
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { HttpError } from "./api";
import { UploadedFile } from "@/models";

// Resolved from the project root so the storefront and the admin app (admin/, which sets STORE_ROOT)
// read and write the same folder.
export const UPLOAD_DIR = path.resolve(process.env.STORE_ROOT || process.cwd(), process.env.UPLOAD_DIR || "./uploads");
export const MAX_UPLOAD_BYTES = (Number(process.env.MAX_UPLOAD_MB) || 20) * 1024 * 1024;

const TYPES = {
  "application/pdf": { ext: "pdf", magic: [[0x25, 0x50, 0x44, 0x46]] },
  "image/png": { ext: "png", magic: [[0x89, 0x50, 0x4e, 0x47]] },
  "image/jpeg": { ext: "jpg", magic: [[0xff, 0xd8, 0xff]] },
  "image/webp": { ext: "webp", magic: [[0x52, 0x49, 0x46, 0x46]] },
} as const;
type Mime = keyof typeof TYPES;

export const DESIGN_MIME_TYPES: Mime[] = ["application/pdf", "image/png", "image/jpeg"];
export const IMAGE_MIME_TYPES: Mime[] = ["image/png", "image/jpeg", "image/webp"];

/** Detect the real type from the file's first bytes (never trust the browser's MIME). */
function sniff(buf: Buffer): Mime | null {
  for (const [mime, def] of Object.entries(TYPES) as [Mime, (typeof TYPES)[Mime]][]) {
    if (def.magic.some((sig) => sig.every((b, i) => buf[i] === b))) return mime;
  }
  return null;
}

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
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const storedName = `${crypto.randomBytes(16).toString("hex")}.${TYPES[mime].ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, storedName), buf);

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
  // storedName is always 32 hex chars + extension; reject anything else (no path traversal).
  if (!/^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(storedName)) return null;
  try {
    return await fs.readFile(path.join(UPLOAD_DIR, storedName));
  } catch {
    return null;
  }
}

export async function deleteStoredFile(storedName: string) {
  if (!/^[a-f0-9]{32}\.(pdf|png|jpg|webp)$/.test(storedName)) return;
  await fs.unlink(path.join(UPLOAD_DIR, storedName)).catch(() => undefined);
}
