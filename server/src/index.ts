import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";

import { createApp } from "./createApp.js";
import { pool } from "./db/pool.js";
import { runMigrations } from "./db/migrate.js";
import { seedDatabase } from "./db/seed.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const app = createApp();
const PORT = Number(process.env.PORT) || 3000;

async function start(): Promise<void> {
  if (pool) {
    try {
      await runMigrations(pool);
      await seedDatabase(pool);
      console.log("Database migrated and seeded.");
    } catch (e) {
      console.error("Database migrate/seed failed:", e);
      process.exit(1);
    }
  } else {
    console.warn("DATABASE_URL not set; auth and CRUD routes will return 503 for DB operations.");
  }

  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });
}

void start();
