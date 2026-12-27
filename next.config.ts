import type { NextConfig } from "next";
import { API_CSP } from "./lib/csp";

/**
 * Security headers applied to every response.
 *
 * HSTS is only meaningful over HTTPS; browsers ignore it on plain HTTP, so it
 * is safe to send in development too.
 */
const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

/**
 * Framing protection is production-only on purpose.
 *
 * `X-Frame-Options: DENY` would also block the app from being embedded by
 * development tooling and preview environments that render the app in an
 * iframe. Production traffic gets the strict value; local development keeps
 * the tooling usable. `frame-ancestors` below is reported either way.
 */
const framingHeaders =
  process.env.NODE_ENV === "production"
    ? [{ key: "X-Frame-Options", value: "DENY" }]
    : [];

/**
 * Content Security Policy.
 *
 * Pages that run JavaScript (/dashboard, /admin, /login) get a per-request
 * nonce from `middleware.ts` — a static policy cannot describe inline
 * bootstrap scripts without allowing `'unsafe-inline'` for scripts, which
 * defeats the point.
 *
 * Two surfaces stay here, because they never pass through that middleware:
 *
 * - API routes: they return JSON, so the strictest possible policy applies.
 * - The landing page: it is statically prerendered, and adding a nonce would
 *   force it to render dynamically on every request. It gets the report-only
 *   policy below until it earns a nonce.
 */
const staticLandingCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "report-uri /api/csp-report",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  // Do not advertise the framework via the X-Powered-By header.
  poweredByHeader: false,
  // Never ship source maps to the browser.
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...securityHeaders, ...framingHeaders],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Content-Security-Policy", value: API_CSP }],
      },
      {
        source: "/",
        headers: [
          {
            key: "Content-Security-Policy-Report-Only",
            value: staticLandingCsp,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
