# Smart Hospital System

Next.js (App Router) + TypeScript + Tailwind CSS starter for a hospital
information system. This repository currently provides the platform layer —
database schema, authentication, role-based authorization, audit trail and
security headers. Clinical modules (patients, appointments, encounters,
pharmacy, admission) are not implemented yet; see `PROJECT_ANALYSIS_FA.md` for
the gap analysis and roadmap.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript strict |
| Styling | Tailwind CSS 4, RTL layout, Vazirmatn font |
| Database | PostgreSQL + Drizzle ORM (migrations in `drizzle/`) |
| Auth | Better-Auth 1.7 — database sessions, Argon2id password hashing |
| Authorization | In-house policy matrix (`lib/authz/policy.ts`) |
| Tests | Vitest + Testing Library + PGlite (real Postgres in-process) |
| CI | GitHub Actions: lint → typecheck → test → build |

## Getting started

Prerequisites: Node.js 22+, and a PostgreSQL 16 instance (managed Postgres,
Docker, or on-premise).

```bash
npm ci

# 1. Configure the environment
cp .env.example .env          # then fill in DATABASE_URL and BETTER_AUTH_SECRET
openssl rand -base64 48       # use this output for BETTER_AUTH_SECRET

# 2. Create the schema (tables, seeded roles, append-only audit trigger)
npm run db:migrate

# 3. Create the first administrator — there is no public sign-up
npm run user:create -- \
  --email admin@hospital.example \
  --name "مدیر سیستم" \
  --password 'a-long-random-password' \
  --role ADMIN

# 4. Run
npm run dev                   # http://localhost:3000
```

Sign in at `/login`. Staff accounts are provisioned only through
`npm run user:create` (repeat `--role` to grant several roles).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint (0 errors required in CI) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest suite (runs against PGlite — no database needed) |
| `npm run db:generate` | Generate a migration from `db/schema.ts` changes |
| `npm run db:migrate` | Apply pending migrations |
| `npm run user:create` | Create a staff account with roles |

## Where things live

| Path | Contents |
|---|---|
| `db/schema.ts` | Tables: Better-Auth core, roles, `user_role`, `audit_log` |
| `drizzle/` | SQL migrations, including role seeds and the audit trigger |
| `lib/env.ts` | Validated server environment (fails loudly, never half-configured) |
| `lib/auth.ts` | Better-Auth configuration |
| `lib/authz/` | Roles, policy matrix, `requireActor`, scoped repositories, provisioning |
| `lib/audit/` | Append-only audit writer and reader |
| `lib/csp.ts`, `middleware.ts` | Per-request CSP nonce and route protection |
| `app/api/auth/[...all]` | Better-Auth endpoints |
| `app/(login, dashboard, admin)` | UI, all server-guarded |

## Security model

- **Authentication** — database-backed sessions, Argon2id hashes, `HttpOnly`
  `SameSite=Lax` cookies, `Secure` and `__Host-` prefix in production, 8-hour
  sessions, built-in rate limiting on auth endpoints.
- **Authorization** — deny-by-default policy matrix in pure code, enforced on
  the server in the data layer. Middleware only redirects; it is never the
  trust boundary.
- **Audit** — every sign-in and every denied request is recorded in
  `audit_log`, a table whose UPDATE and DELETE are rejected by a database
  trigger.
- **Headers** — see `docs/security-headers.md`, including the CSP rollout
  stages (`CSP_MODE`).

## Documentation

- `PROJECT_ANALYSIS_FA.md` — analysis of the original repository (Persian)
- `PLAN_SEC-01_auth_rbac.md` — authentication and authorization plan
- `PLAN_SEC-02_security_headers.md`, `docs/security-headers.md` — header policy
