import { z } from "zod";

/**
 * Server-side environment schema.
 *
 * Parsed lazily (on first call) rather than at module load so that `next build`
 * and unit tests can run without a database or a real secret. Anything that
 * touches the database or creates sessions is server-only and therefore only
 * ever executes in a request context.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must start with postgres:// or postgresql://"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z
    .string()
    .url("BETTER_AUTH_URL must be an absolute URL")
    .default("http://localhost:3000"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/**
 * Validates and returns the server environment.
 * Throws a single readable error listing every invalid/missing variable.
 */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid server environment. Copy .env.example to .env and fill it in:\n${details}`,
    );
  }

  cached = parsed.data;
  return cached;
}

/** Test/reset helper — clears the memoised value. */
export function resetServerEnvCache(): void {
  cached = undefined;
}
