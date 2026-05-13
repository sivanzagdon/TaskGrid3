import { Router } from "express";

import { pool } from "../db/pool.js";
import type { UserRole } from "../constants.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const managerRoles: UserRole[] = ["ADMIN", "MANAGER"];

export const usersRouter = Router();

usersRouter.use(requireAuth);

/** Technicians for service request assignee dropdown (managers and admins). */
usersRouter.get("/technicians", requireRole(managerRoles), async (_req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const { rows } = await pool.query<{ id: string; email: string }>(
      `SELECT id, email FROM users WHERE role = 'TECH'::user_role ORDER BY email`,
    );
    res.json({ technicians: rows });
  } catch (e) {
    next(e);
  }
});
