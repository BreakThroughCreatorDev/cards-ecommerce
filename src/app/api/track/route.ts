import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageViews } from "@/db/schema";
import { dayKey } from "@/services/stats";

// Anonymous page-view counter (no cookies, no IPs stored).
export async function POST(req: Request) {
  try {
    const { path } = await req.json();
    if (typeof path !== "string" || !path.startsWith("/") || path.length > 200 || path.startsWith("/admin")) {
      return new NextResponse(null, { status: 204 });
    }
    const clean = path.startsWith("/order-confirmation") ? "/order-confirmation" : path.split("?")[0];
    await db
      .insert(pageViews)
      .values({ day: dayKey(), path: clean, views: 1 })
      .onConflictDoUpdate({ target: [pageViews.day, pageViews.path], set: { views: sql`${pageViews.views} + 1` } });
  } catch {
    /* tracking must never break the site */
  }
  return new NextResponse(null, { status: 204 });
}
