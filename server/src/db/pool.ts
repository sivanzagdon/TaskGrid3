import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const { Pool } = pg;
export const pool =
  process.env.DATABASE_URL != null && process.env.DATABASE_URL.length > 0
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : null;
