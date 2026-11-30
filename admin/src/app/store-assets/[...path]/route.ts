import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";

// Serves the storefront's bundled images (public/images, public/brand) inside the admin app, so
// product photos and the logo preview correctly here. Reached via the /images and /brand rewrites
// in next.config.ts.
const ROOT = path.resolve(process.env.STORE_ROOT || path.resolve(process.cwd(), ".."), "public");
const ALLOWED = new Set(["images", "brand"]);
const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const ext = parts.at(-1)?.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED.has(parts[0]) || !TYPES[ext] || parts.some((p) => p === ".." || p.includes("\\"))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const file = path.resolve(ROOT, ...parts);
  if (!file.startsWith(ROOT + path.sep)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const buf = await fs.readFile(file);
    return new NextResponse(new Uint8Array(buf), {
      headers: { "Content-Type": TYPES[ext], "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
