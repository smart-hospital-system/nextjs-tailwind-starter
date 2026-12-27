import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/**
 * Database interface accepted by repositories.
 *
 * Deliberately driver-agnostic so the same code runs against node-postgres in
 * production and PGlite in tests, instead of casting one to the other in every
 * test file.
 */
export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;
