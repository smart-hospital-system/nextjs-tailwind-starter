import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, createNonce, cspHeaderName, getCspMode } from "@/lib/csp";

/**
 * Two jobs, both per request:
 *
 * 1. Coarse route protection for authenticated areas.
 *
 *    IMPORTANT: this is a redirect/UX layer, not a trust boundary. Middleware
 *    runs on the edge and cannot validate the session against the database, so
 *    it only checks that a session cookie *exists*. Every protected page and
 *    route handler must additionally call `requireActor()` /
 *    `assertPermission()` on the server (see lib/authz). A forged or expired
 *    cookie gets past this file and is stopped there.
 *
 * 2. A per-response CSP nonce (see lib/csp.ts for the rollout stages). The
 *    policy is put on the *request* header as well, which is how Next.js finds
 *    the nonce and stamps it onto its own script tags.
 */

const PROTECTED_PREFIXES = ["/dashboard", "/admin"];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isProtected(pathname) && !getSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const mode = getCspMode();
  const headerName = cspHeaderName(mode);

  if (!headerName) {
    return NextResponse.next();
  }

  const nonce = createNonce();
  const policy = buildCsp({
    nonce,
    development: process.env.NODE_ENV !== "production",
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js reads the nonce from this request header to annotate its scripts,
  // regardless of whether the response header reports or enforces.
  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(headerName, policy);
  response.headers.set("x-nonce", nonce);

  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login"],
};
