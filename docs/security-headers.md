# Security headers

This document records the HTTP security headers set in `next.config.ts` and the
reasoning behind each one. Referenced from `next.config.ts` comments.

## What is applied

Every response — pages, API routes and static assets under `/_next/*` — gets the
headers below, via `headers()` in `next.config.ts` with `source: "/:path*"`.

| Header | Value | Why |
|---|---|---|
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Pins the origin to HTTPS for two years, preventing protocol-downgrade and cookie-hijacking attacks. Ignored by browsers on plain HTTP, so harmless locally. Requires HTTPS in production to have any effect. |
| `X-Content-Type-Options` | `nosniff` | Stops the browser from MIME-sniffing a response into a type we did not declare (e.g. treating an uploaded file as a script). |
| `X-Frame-Options` | `DENY` (production only) | Blocks clickjacking for browsers that do not implement `frame-ancestors`. See the development exception below. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Prevents internal paths and patient identifiers from leaking through the `Referer` header to third parties. |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` | Denies access to powerful browser APIs the app does not use. Revisit when features need them (e.g. document capture). |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates the browsing context from cross-origin windows. |
| `Cross-Origin-Resource-Policy` | `same-origin` | Prevents other origins from embedding our resources. |
| `X-DNS-Prefetch-Control` | `on` | Allows DNS prefetching for performance; no security impact on its own. |
| `X-Powered-By` | removed (`poweredByHeader: false`) | Avoids advertising the framework and version to attackers. |

## Content Security Policy: nonce per request

There is no single policy any more, because the surfaces have different needs.
`lib/csp.ts` builds every policy string; nothing is duplicated by hand.

### Application pages (`/dashboard`, `/admin/*`, `/login`)

`middleware.ts` mints a fresh 128-bit nonce per response and sends:

```
default-src 'self';
script-src 'self' 'nonce-<random>' 'strict-dynamic';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
connect-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
worker-src 'self' blob:;
manifest-src 'self';
report-uri /api/csp-report;
upgrade-insecure-requests
```

The same policy is written to the **request** headers, which is how Next.js
learns the nonce and stamps it onto its own script tags. Verified behaviour: a
production build returns 15 script tags on `/login`, and every one of them
carries the nonce from that response (`x-nonce` header echoed for observability).

`'strict-dynamic'` is what makes this practical: the nonce approves the
bootstrap script, and that script may load the chunk graph without us
enumerating hashes. It also causes browsers to **ignore** `'unsafe-inline'` in
`script-src`, so inline scripts are genuinely covered — which is why the
directive is absent from `script-src` entirely.

`style-src` still allows `'unsafe-inline'`: Next injects inline component
styles, and there is no style-nonce propagation. The weakening is bounded to
styling and cannot execute script.

### Rollout stages — `CSP_MODE`

| Value | Response header | Use |
|---|---|---|
| `report` (default) | `Content-Security-Policy-Report-Only` | First deployment: collect violations, block nothing. |
| `enforce` | `Content-Security-Policy` | Once the report stream on `/api/csp-report` is quiet for real traffic. |
| `off` | none | Kill switch if a rollout breaks rendering. |

Promotion to `enforce` is a deliberate operator decision, not a code change:
set the env var, watch the reports, roll back by setting `CSP_MODE=off`.

### API routes (`/api/*`)

Enforced, nonce-free, because JSON responses execute nothing:

```
Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'
```

### Landing page (`/`)

Kept **static**. A nonce would force dynamic rendering on every request, so the
landing page keeps the report-only policy from the previous phase
(`script-src 'self' 'unsafe-inline'`) until it is worth the trade. This is the
only remaining `'unsafe-inline'` for scripts anywhere in the app, and it is
limited to a page that performs no authenticated action.

### Report endpoint

`POST /api/csp-report` accepts `application/csp-report` and
`application/reports+json`, caps the body at 8 KiB, parses only
`violated-directive`/`blocked-uri`, and logs those two fields. It never echoes
input back, so a caller cannot use it to reflect content. Public by design: a
report endpoint behind authentication collects nothing.

## Development exception for framing

`X-Frame-Options: DENY` is **not** sent when `NODE_ENV !== "production"`.

Reason: development tooling and preview environments embed the app in an
iframe. A cross-origin `DENY`/`SAMEORIGIN` would render a blank preview and make
local UI work impossible. Production keeps `DENY`, and the report-only CSP still
reports `frame-ancestors` on every environment.

## Not covered here

- **`report-to` is not configured yet.** `report-uri` (the fallback) is sent;
  the modern `Reporting-Endpoints` header can be added once we know which
  collector we keep.
- **Authentication and authorization** now exist — see `PLAN_SEC-01_auth_rbac.md`
  and `lib/authz`. Rate limiting is applied by Better-Auth for auth endpoints
  only; per-route API limits are still open.
- **No HTTPS termination config.** HSTS assumes TLS is terminated in front of
  the app (reverse proxy / load balancer / Vercel).

## Verifying

```bash
npm run build && npm start -- -p 3100 &
curl -sSI http://127.0.0.1:3100/ | grep -iE 'strict-transport|content-security|x-frame|referrer|permissions|origin-opener|origin-resource|powered-by'
```

Expected: the headers above are present, `X-Frame-Options: DENY` appears in a
production build, and `X-Powered-By` is absent.

CSP wiring:

```bash
# page routes: report-only by default, with a nonce on every script tag
curl -sS -D /tmp/h.txt -o /tmp/b.html http://127.0.0.1:3100/login
N=$(grep -i '^x-nonce:' /tmp/h.txt | cut -d' ' -f2 | tr -d '\r')
grep -c "nonce=\"$N\"" /tmp/b.html        # > 0

# API routes: enforced and script-free
curl -sSI http://127.0.0.1:3100/api/hello | grep -i content-security-policy

# enforce instead of report
CSP_MODE=enforce npm start -- -p 3100 &        # header becomes Content-Security-Policy
```
