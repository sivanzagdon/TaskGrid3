import { Router } from "express";

import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get("/counts", async (_req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const { rows } = await pool.query<{
      open: string;
      urgent: string;
      completed: string;
    }>(
      `SELECT
         (SELECT COUNT(*)::text FROM service_requests
          WHERE status NOT IN ('DONE', 'CANCELLED')) AS open,
         (SELECT COUNT(*)::text FROM service_requests
          WHERE priority = 'URGENT' AND status <> 'DONE') AS urgent,
         (SELECT COUNT(*)::text FROM service_requests
          WHERE status = 'DONE') AS completed`,
    );
    const row = rows[0];
    res.json({
      open: Number(row?.open ?? 0),
      urgent: Number(row?.urgent ?? 0),
      completed: Number(row?.completed ?? 0),
    });
  } catch (e) {
    next(e);
  }
});
