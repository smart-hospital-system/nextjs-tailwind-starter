import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";

/**
 * Spins up a throwaway Postgres (PGlite — real Postgres compiled to WASM) and
 * applies the committed migrations, so tests exercise the same SQL that runs in
 * production without requiring Docker or a local database server.
 */
export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });

  await migrate(db, { migrationsFolder: "./drizzle" });

  return {
    db,
    client,
    async close() {
      await client.close();
    },
  };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;
