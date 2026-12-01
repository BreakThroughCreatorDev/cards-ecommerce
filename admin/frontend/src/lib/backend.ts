import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

/** Address of the NestJS admin backend (admin/backend). */
export const API_URL = (process.env.ADMIN_API_URL || "http://localhost:4000").replace(/\/+$/, "");

/**
 * Server-side GET to the admin backend, forwarding the visitor's session cookie.
 * 401 → login page, 404 → Next's not-found page, anything else non-2xx → error.
 */
export async function backend<T>(path: string, query?: Record<string, string | undefined>): Promise<T> {
  const qs = query ? new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1])).toString() : "";
  const url = `${API_URL}/api/admin${path}${qs ? `?${qs}` : ""}`;
  const cookie = (await cookies()).toString();
  const res = await fetch(url, { headers: cookie ? { cookie } : {}, cache: "no-store" });
  if (res.status === 401) redirect("/admin/login");
  if (res.status === 404) notFound();
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Admin API ${path} failed (${res.status}): ${body.error ?? res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export interface AdminMe {
  admin: { id: string; name: string; email: string; role: string };
  siteName: string;
  logoUrl: string;
  badges: { enquiries: number; designs: number };
}

/** The signed-in admin, or null (no redirect) — used by the login page. */
export async function currentAdmin(): Promise<AdminMe | null> {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  const res = await fetch(`${API_URL}/api/admin/auth/me`, { headers: { cookie }, cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as AdminMe) : null;
}

/** Public branding for the login screen. */
export async function branding(): Promise<{ siteName: string; logoUrl: string }> {
  const res = await fetch(`${API_URL}/api/admin/auth/branding`, { cache: "no-store" }).catch(() => null);
  return res?.ok ? res.json() : { siteName: "Admin", logoUrl: "" };
}
