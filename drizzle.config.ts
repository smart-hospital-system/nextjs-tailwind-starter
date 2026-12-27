import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  // `drizzle-kit generate` only needs a dialect and credential shape; it does
  // not connect. Migrations are applied with `drizzle-kit migrate` (or the
  // migrator in tests) against the real DATABASE_URL.
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://localhost:5432/placeholder",
  },
  strict: true,
  verbose: true,
});
