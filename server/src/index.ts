import "dotenv/config";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { createDbPool } from "./platform/db.js";
import { loadEnv } from "./platform/env.js";

const env = loadEnv();
const { pool, db } = createDbPool(env.DATABASE_URL);

const app = createApp({
  db,
  pool,
  corsOrigin: env.CORS_ORIGIN,
  sessionCookieName: env.SESSION_COOKIE_NAME,
  isProduction: env.NODE_ENV === "production",
});

const server = serve(
  {
    fetch: app.fetch,
    port: env.PORT,
  },
  (info) => {
    console.log(`[server] Elixir API listening on http://localhost:${info.port}`);
  },
);

const shutdown = async () => {
  server.close();
  await pool.end();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
