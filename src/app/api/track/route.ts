import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { PageView } from "@/models";
import { dayKey } from "@/services/stats";

// Anonymous page-view counter (no cookies, no IPs stored).
export async function POST(req: Request) {
  try {
    const { path } = await req.json();
    if (typeof path !== "string" || !path.startsWith("/") || path.length > 200 || path.startsWith("/admin")) {
      return new NextResponse(null, { status: 204 });
    }
    const clean = path.startsWith("/order-confirmation") ? "/order-confirmation" : path.split("?")[0];
    await connectDB();
    await PageView.updateOne({ day: dayKey(), path: clean }, { $inc: { views: 1 } }, { upsert: true });
  } catch {
    /* tracking must never break the site */
  }
  return new NextResponse(null, { status: 204 });
}
