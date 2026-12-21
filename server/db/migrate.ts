import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgres://elixir:elixir_dev@localhost:15432/elixir_db";
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 2 });

  try {
    const db = drizzle(pool);
    await migrate(db, {
      migrationsFolder: path.resolve(__dirname, "migrations"),
    });
    console.log("[migrate] Migrations applied successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[migrate] Failed:", err);
  process.exit(1);
});
