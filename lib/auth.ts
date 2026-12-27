import { hash, verify } from "@node-rs/argon2";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db";
import { safeRecordAuditEvent } from "@/lib/audit/log";
import { authSchema } from "@/db/schema";
import { getServerEnv } from "./env";

/**
 * Better-Auth instance, created lazily.
 *
 * Building it at module load would force a database connection (and a valid
 * secret) during `next build`; creating it on first request keeps the build
 * hermetic and moves configuration failures to the first real request, where
 * `lib/env.ts` reports them clearly.
 */
function createAuth() {
  const env = getServerEnv();

  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: authSchema,
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      autoSignIn: true,
      password: {
        // Argon2id with OWASP-recommended parameters (19 MiB, t=2, p=1).
        hash: (password: string) =>
          hash(password, { memoryCost: 19_456, timeCost: 2, parallelism: 1 }),
        verify: ({ hash: storedHash, password }) => verify(storedHash, password),
      },
    },
    session: {
      // Staff shifts are long, but a session should not outlive them.
      expiresIn: 60 * 60 * 8,
      updateAge: 60 * 15,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: {
      useSecureCookies: env.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: env.NODE_ENV === "production",
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 20,
    },
    databaseHooks: {
      session: {
        create: {
          // Every successful sign-in leaves a trail: who, when, from where.
          // Best-effort so a broken audit table cannot block authentication
          // itself; the failure is logged loudly instead.
          after: async (session) => {
            await safeRecordAuditEvent(getDb(), {
              actorId: session.userId,
              action: "auth.login",
              outcome: "success",
              resourceType: "session",
              resourceId: session.id,
              ipAddress: session.ipAddress ?? null,
              userAgent: session.userAgent ?? null,
            });
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

export function getAuth(): Auth {
  if (!instance) instance = createAuth();
  return instance;
}

/** Test helper — drops the memoised instance. */
export function resetAuthCache(): void {
  instance = undefined;
}
