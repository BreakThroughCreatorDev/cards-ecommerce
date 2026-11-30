import { NextResponse } from "next/server";
import { readStoredFile } from "@/lib/uploads";

const TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

// Serves uploaded files by their random stored name. `?download=1` forces a download.
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const buf = await readStoredFile(name);
  if (!buf) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const ext = name.split(".").pop()!;
  const url = new URL(req.url);
  const filename = url.searchParams.get("filename")?.replace(/[^\w.\- ()]/g, "_") || name;
  const headers: Record<string, string> = {
    "Content-Type": TYPES[ext],
    "Content-Length": String(buf.length),
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  if (url.searchParams.get("download") === "1") headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  return new NextResponse(new Uint8Array(buf), { headers });
}
