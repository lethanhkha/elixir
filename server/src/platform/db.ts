import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "../../db/schema/index.js";

export type ElixirDb = ReturnType<typeof drizzle<typeof schema>>;

/**
 * Create PostgreSQL pool with conservative budget per deployment-and-verification.md:
 * max 4 connections, 1000ms acquire timeout.
 */
export function createDbPool(databaseUrl: string) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 4,
    connectionTimeoutMillis: 1000,
  });
  const db = drizzle(pool, { schema });
  return { pool, db };
}
