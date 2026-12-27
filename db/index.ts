import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

/**
 * Lazily-created database handle.
 *
 * Nothing connects at import time, which keeps `next build` and unit tests
 * working without a database. The pool is memoised per process.
 */
export type Database = ReturnType<typeof drizzle<typeof schema>>;

let pool: Pool | undefined;
let database: Database | undefined;

export function getDb(): Database {
  if (!database) {
    const { DATABASE_URL } = getServerEnv();
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    database = drizzle(pool, { schema });
  }
  return database;
}

/** Closes the pool. Used by scripts and tests. */
export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
  database = undefined;
}

export { schema };
