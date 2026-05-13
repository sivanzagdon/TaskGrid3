import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";

import { pool } from "../db/pool.js";
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from "../middleware/auth.js";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const authRouter = Router();

authRouter.post("/login", async (req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid credentials payload", details: parsed.error.flatten() });
      return;
    }
    const { email, password } = parsed.data;
    const { rows } = await pool.query<{
      id: string;
      email: string;
      password_hash: string;
      role: "ADMIN" | "MANAGER" | "TECH";
    }>(
      `SELECT id, email, password_hash, role::text AS role FROM users WHERE lower(email) = lower($1)`,
      [email],
    );
    const user = rows[0];
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }
    const token = signAuthToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });
    setAuthCookie(res, token);
    res.json({
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});
