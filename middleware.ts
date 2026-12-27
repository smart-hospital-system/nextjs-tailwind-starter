import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Coarse route protection.
 *
 * IMPORTANT: this is a redirect/UX layer, not a trust boundary. Middleware runs
 * on the edge and cannot validate the session against the database, so it only
 * checks that a session cookie *exists*. Every protected page and route handler
 * must additionally call `requireSession()` / `assertPermission()` on the
 * server (see lib/authz). A forged or expired cookie gets past this file and is
 * stopped there.
 */

const PROTECTED_PREFIXES = ["/dashboard", "/admin"];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isProtected(pathname)) {
    return NextResponse.next();
  }

  if (!getSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
