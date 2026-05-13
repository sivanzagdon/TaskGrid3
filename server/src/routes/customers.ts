import { Router } from "express";
import { z } from "zod";

import type { UserRole } from "../constants.js";
import { pool } from "../db/pool.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const uuid = z.string().uuid();

const optionalEmail = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? undefined : val),
  z.string().trim().email().optional(),
);

const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: optionalEmail,
  phone: z.string().trim().max(50).optional().nullable(),
});

const customerUpdateSchema = customerCreateSchema.partial();

const managerRoles: UserRole[] = ["ADMIN", "MANAGER"];

export const customersRouter = Router();

customersRouter.use(requireAuth);

customersRouter.get("/", async (_req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const { rows } = await pool.query<{
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT id, name, email, phone, created_at::text, updated_at::text
       FROM customers
       ORDER BY created_at DESC`,
    );
    res.json({ customers: rows });
  } catch (e) {
    next(e);
  }
});

customersRouter.get("/:id", async (req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const idParse = uuid.safeParse(req.params.id);
    if (!idParse.success) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const { rows } = await pool.query<{
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT id, name, email, phone, created_at::text, updated_at::text
       FROM customers WHERE id = $1`,
      [idParse.data],
    );
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }
    res.json({ customer: row });
  } catch (e) {
    next(e);
  }
});

customersRouter.post("/", requireRole(managerRoles), async (req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const parsed = customerCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const { name, email, phone } = parsed.data;
    const emailValue = email ?? null;
    const { rows } = await pool.query<{
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `INSERT INTO customers (name, email, phone)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, phone, created_at::text, updated_at::text`,
      [name, emailValue, phone ?? null],
    );
    res.status(201).json({ customer: rows[0] });
  } catch (e) {
    next(e);
  }
});

customersRouter.put("/:id", requireRole(managerRoles), async (req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const idParse = uuid.safeParse(req.params.id);
    if (!idParse.success) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = customerUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const body = parsed.data;
    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.email !== undefined) updates.email = body.email ?? null;
    if (body.phone !== undefined) updates.phone = body.phone;
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const keys = Object.keys(updates) as (keyof typeof updates)[];
    const setClauses = keys.map((key, idx) => `${key} = $${idx + 1}`);
    const values = keys.map((key) => updates[key]);
    const idParam = values.length + 1;
    values.push(idParse.data);

    const { rows } = await pool.query<{
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `UPDATE customers SET ${setClauses.join(", ")}, updated_at = now()
       WHERE id = $${idParam}
       RETURNING id, name, email, phone, created_at::text, updated_at::text`,
      values,
    );
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }
    res.json({ customer: row });
  } catch (e) {
    next(e);
  }
});

customersRouter.delete("/:id", requireRole(managerRoles), async (req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const idParse = uuid.safeParse(req.params.id);
    if (!idParse.success) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const { rowCount } = await pool.query(`DELETE FROM customers WHERE id = $1`, [idParse.data]);
    if (!rowCount) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});
