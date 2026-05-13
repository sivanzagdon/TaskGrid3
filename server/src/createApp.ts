import cookieParser from "cookie-parser";
import express from "express";
import { ZodError } from "zod";

import { pool } from "./db/pool.js";
import { requireAuth } from "./middleware/auth.js";
import { authRouter } from "./routes/auth.js";
import { customersRouter } from "./routes/customers.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { serviceRequestsRouter } from "./routes/serviceRequests.js";
import { usersRouter } from "./routes/users.js";

export function createApp(): express.Application {
  const app = express();

  app.use(cookieParser());
  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    if (!pool) {
      res.status(503).json({
        ok: false,
        db: false,
        error: "DATABASE_URL is not set",
      });
      return;
    }

    try {
      await pool.query("select 1 as ok");
      res.json({ ok: true, db: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "unknown error";
      res.status(503).json({ ok: false, db: false, error: message });
    }
  });

  app.use("/api/auth", authRouter);

  app.get("/api/me", requireAuth, (req, res) => {
    const u = req.user;
    if (!u) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    res.json({ user: u });
  });

  app.use("/api/customers", customersRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/service-requests", serviceRequestsRouter);
  app.use("/api/dashboard", dashboardRouter);

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: "Validation failed", details: err.flatten() });
      return;
    }
    const message = err instanceof Error ? err.message : "Internal server error";
    console.error(err);
    res.status(500).json({ error: message });
  });

  return app;
}
