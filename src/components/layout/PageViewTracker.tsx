"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Records an anonymous page view for the admin dashboard's traffic chart. */
export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const body = JSON.stringify({ path: pathname });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
  }, [pathname]);
  return null;
}
