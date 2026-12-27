/**
 * Content Security Policy built per request around a nonce.
 *
 * Rollout stages, selected with `CSP_MODE`:
 * - `report` (default) — send `Content-Security-Policy-Report-Only`; the
 *   browser reports violations but blocks nothing. Safe first stage: we learn
 *   what the real policy needs before turning it on.
 * - `enforce` — send `Content-Security-Policy`; violations are blocked.
 * - `off` — send nothing (used to isolate a broken rollout).
 *
 * The mode is read here rather than from lib/env.ts because middleware runs on
 * the edge and must not require the full server environment (database URL,
 * auth secret) to be present.
 */
export type CspMode = "off" | "report" | "enforce";

export const CSP_REPORT_PATH = "/api/csp-report";

export function resolveCspMode(raw: string | undefined): CspMode {
  if (raw === "enforce" || raw === "off") return raw;
  return "report";
}

export function getCspMode(): CspMode {
  return resolveCspMode(process.env.CSP_MODE);
}

/** Header name that carries the policy for the resolved mode. */
export function cspHeaderName(mode: CspMode): string | null {
  if (mode === "off") return null;
  return mode === "enforce"
    ? "Content-Security-Policy"
    : "Content-Security-Policy-Report-Only";
}

/**
 * A fresh nonce per response. 16 random bytes, base64 — the same shape Next.js
 * expects when it stamps the nonce onto its own script tags.
 *
 * `crypto.getRandomValues` is available both in the Node.js runtime and on the
 * edge, so this works in middleware without a Node-only import.
 */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary);
}

export interface CspOptions {
  nonce: string;
  /** Adds the dev-only allowances Next.js needs for hot reload. */
  development?: boolean;
}

/**
 * Builds the policy string.
 *
 * `strict-dynamic` lets a nonce-approved script load its own dependencies
 * (which is how Next.js hydrates), so we do not have to enumerate chunk URLs —
 * and, importantly, it makes `'unsafe-inline'` be ignored by modern browsers,
 * so inline scripts are covered by the nonce instead of being allowed
 * wholesale.
 */
export function buildCsp({ nonce, development = false }: CspOptions): string {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(development ? ["'unsafe-eval'"] : []),
  ];

  // Next.js injects inline styles for components; a style nonce is not
  // propagated to them, so 'unsafe-inline' remains for styles only. This is a
  // known, bounded weakening: it cannot execute script.
  const styleSrc = ["'self'", "'unsafe-inline'"];

  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `style-src ${styleSrc.join(" ")}`,
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    // Reporting: `report-to` is the modern channel, `report-uri` the fallback
    // still used by Safari.
    `report-uri ${CSP_REPORT_PATH}`,
    "upgrade-insecure-requests",
  ].join("; ");
}

/**
 * Policy for JSON API routes: no scripts, no frames, no plugins. Applied in
 * next.config.ts so it also covers responses that never pass through
 * middleware.
 */
export const API_CSP =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
