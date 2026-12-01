import { NextResponse, type NextRequest } from "next/server";

// Name of the session cookie set by the NestJS backend (admin/backend; see src/lib/auth.ts in the project root).
const ADMIN_COOKIE = "admin_session";

/**
 * Fast first gate for admin pages: no session cookie → straight to the login page. The backend
 * (admin/backend) does the real check on every request, and pages redirect to login if it says 401.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login" || req.cookies.has(ADMIN_COOKIE)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = pathname === "/admin" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*"],
};
