import { Hono } from "hono";
import type { ElixirDb } from "../../platform/db.js";
import type { AppVariables } from "../identity/middleware.js";
import { getPublicMenu } from "./repository.js";

export function createCatalogRoutes(db: ElixirDb) {
  const app = new Hono<{ Variables: AppVariables }>();

  app.get("/menu", async (c) => {
    const menu = await getPublicMenu(db);
    return c.json(menu, 200);
  });

  return app;
}
