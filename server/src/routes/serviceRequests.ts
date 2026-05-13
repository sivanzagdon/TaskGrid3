import { Router } from "express";
import { z } from "zod";

import type { UserRole } from "../constants.js";
import { pool } from "../db/pool.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const uuid = z.string().uuid();
const statusEnum = z.enum(["OPEN", "IN_PROGRESS", "DONE", "CANCELLED"]);
const priorityEnum = z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]);

const managerRoles: UserRole[] = ["ADMIN", "MANAGER"];

const listQuerySchema = z.object({
  status: z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : v),
    statusEnum.optional(),
  ),
});

const createBodySchema = z.object({
  customerId: uuid,
  title: z.string().trim().min(1).max(200),
  description: z
    .preprocess((val) => (val === "" || val === null ? undefined : val), z.string().trim().max(5000).optional())
    .optional(),
  priority: priorityEnum.optional(),
  status: statusEnum.optional(),
  assignedUserId: z.union([uuid, z.null()]).optional(),
});

const patchBodySchema = z
  .object({
    status: statusEnum.optional(),
    assignedUserId: z.union([uuid, z.null()]).optional(),
    comment: z.string().trim().min(1).max(2000).optional(),
  })
  .refine((d) => d.status !== undefined || d.assignedUserId !== undefined || d.comment !== undefined, {
    message: "At least one of status, assignedUserId, or comment is required",
  });

async function assertTechUserId(userId: string): Promise<boolean> {
  if (!pool) return false;
  const { rows } = await pool.query<{ ok: boolean }>(
    `SELECT true AS ok FROM users WHERE id = $1 AND role = 'TECH'::user_role`,
    [userId],
  );
  return Boolean(rows[0]?.ok);
}

async function userEmailById(userId: string): Promise<string | null> {
  if (!pool) return null;
  const { rows } = await pool.query<{ email: string }>(`SELECT email FROM users WHERE id = $1`, [userId]);
  return rows[0]?.email ?? null;
}

export const serviceRequestsRouter = Router();

serviceRequestsRouter.use(requireAuth);

serviceRequestsRouter.get("/", async (req, res, next) => {
  try {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured" });
      return;
    }
    const q = listQuerySchema.safeParse({ status: req.query.status });
    if (!q.success) {
      res.status(400).json({ error: "Invalid query", details: q.error.flatten() });
      return;
    }
    const statusFilter = q.data.status ?? null;
    const { rows } = await pool.query<{
      id: string;
      title: string;
      status: string;
      priority: string;
      customer_id: string;
      customer_name: string;
      assigned_user_id: string | null;
      assignee_email: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT sr.id, sr.title, sr.status::text, sr.priority::text,
              sr.customer_id, c.name AS customer_name,
              sr.assigned_user_id, u.email AS assignee_email,
              sr.created_at::text, sr.updated_at::text
       FROM service_requests sr
       INNER JOIN customers c ON c.id = sr.customer_id
       LEFT JOIN users u ON u.id = sr.assigned_user_id
       WHERE ($1::text IS NULL OR sr.status::text = $1)
       ORDER BY sr.created_at DESC`,
      [statusFilter],
    );
    res.json({ serviceRequests: rows });
  } catch (e) {
    next(e);
  }
});

serviceRequestsRouter.get("/:id", async (req, res, next) => {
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
      title: string;
      description: string | null;
      status: string;
      priority: string;
      customer_id: string;
      customer_name: string;
      assigned_user_id: string | null;
      assignee_email: string | null;
      created_by: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT sr.id, sr.title, sr.description, sr.status::text, sr.priority::text,
              sr.customer_id, c.name AS customer_name,
              sr.assigned_user_id, u.email AS assignee_email,
              sr.created_by::text, sr.created_at::text, sr.updated_at::text
       FROM service_requests sr
       INNER JOIN customers c ON c.id = sr.customer_id
       LEFT JOIN users u ON u.id = sr.assigned_user_id
       WHERE sr.id = $1`,
      [idParse.data],
    );
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: "Service request not found" });
      return;
    }
    const { rows: actRows } = await pool.query<{
      id: string;
      type: string;
      message: string | null;
      meta: unknown;
      created_at: string;
      actor_user_id: string | null;
      actor_email: string | null;
    }>(
      `SELECT ra.id, ra.type::text, ra.message, ra.meta, ra.created_at::text,
              ra.actor_user_id::text, au.email AS actor_email
       FROM request_activities ra
       LEFT JOIN users au ON au.id = ra.actor_user_id
       WHERE ra.service_request_id = $1
       ORDER BY ra.created_at DESC`,
      [idParse.data],
    );
    res.json({
      serviceRequest: row,
      activities: actRows,
    });
  } catch (e) {
    next(e);
  }
});

serviceRequestsRouter.post("/", requireRole(managerRoles), async (req, res, next) => {
  const client = pool;
  if (!client) {
    res.status(503).json({ error: "Database is not configured" });
    return;
  }
  const parsed = createBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { customerId, title, description, priority, status, assignedUserId } = parsed.data;
  const prio = priority ?? "NORMAL";
  const stat = status ?? "OPEN";

  try {
    const { rows: cust } = await client.query(`SELECT id FROM customers WHERE id = $1`, [customerId]);
    if (!cust.length) {
      res.status(400).json({ error: "Customer not found" });
      return;
    }

    let assignee: string | null = null;
    if (assignedUserId !== undefined && assignedUserId !== null) {
      if (!(await assertTechUserId(assignedUserId))) {
        res.status(400).json({ error: "Assignee must be a technician user" });
        return;
      }
      assignee = assignedUserId;
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query("BEGIN");
      const { rows: ins } = await dbClient.query<{
        id: string;
        title: string;
        description: string | null;
        status: string;
        priority: string;
        customer_id: string;
        customer_name: string;
        assigned_user_id: string | null;
        assignee_email: string | null;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>(
        `INSERT INTO service_requests (
           customer_id, title, description, status, priority, assigned_user_id, created_by
         ) VALUES (
           $1, $2, $3, $4::service_request_status, $5::service_request_priority, $6, $7
         )
         RETURNING id, title, description, status::text, priority::text, customer_id,
           (SELECT name FROM customers WHERE id = customer_id) AS customer_name,
           assigned_user_id,
           (SELECT email FROM users WHERE id = assigned_user_id) AS assignee_email,
           created_by::text, created_at::text, updated_at::text`,
        [customerId, title, description ?? null, stat, prio, assignee, user.id],
      );
      const created = ins[0];
      if (!created) {
        await dbClient.query("ROLLBACK");
        res.status(500).json({ error: "Create failed" });
        return;
      }

      await dbClient.query(
        `INSERT INTO request_activities (service_request_id, actor_user_id, type, message, meta)
         VALUES ($1, $2, 'REQUEST_CREATED'::request_activity_type, $3, $4::jsonb)`,
        [
          created.id,
          user.id,
          `Request “${title}” was created.`,
          JSON.stringify({ status: stat, priority: prio }),
        ],
      );

      if (assignee) {
        const email = await userEmailById(assignee);
        await dbClient.query(
          `INSERT INTO request_activities (service_request_id, actor_user_id, type, message, meta)
           VALUES ($1, $2, 'ASSIGNEE_CHANGED'::request_activity_type, $3, $4::jsonb)`,
          [
            created.id,
            user.id,
            email ? `Assigned to ${email}.` : "Technician assigned.",
            JSON.stringify({ to: assignee }),
          ],
        );
      }

      await dbClient.query("COMMIT");
      res.status(201).json({ serviceRequest: created });
    } catch (e) {
      await dbClient.query("ROLLBACK");
      throw e;
    } finally {
      dbClient.release();
    }
  } catch (e) {
    next(e);
  }
});

serviceRequestsRouter.patch("/:id", requireRole(managerRoles), async (req, res, next) => {
  const client = pool;
  if (!client) {
    res.status(503).json({ error: "Database is not configured" });
    return;
  }
  const idParse = uuid.safeParse(req.params.id);
  if (!idParse.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = patchBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const { rows: curRows } = await client.query<{
      status: string;
      assigned_user_id: string | null;
    }>(`SELECT status::text, assigned_user_id::text FROM service_requests WHERE id = $1`, [idParse.data]);
    const current = curRows[0];
    if (!current) {
      res.status(404).json({ error: "Service request not found" });
      return;
    }

    const { status: newStatus, assignedUserId: newAssignRaw, comment } = parsed.data;
    let nextStatus = current.status;
    if (newStatus !== undefined) nextStatus = newStatus;

    let nextAssign = current.assigned_user_id;
    if (newAssignRaw !== undefined) {
      if (newAssignRaw === null) {
        nextAssign = null;
      } else {
        if (!(await assertTechUserId(newAssignRaw))) {
          res.status(400).json({ error: "Assignee must be a technician user" });
          return;
        }
        nextAssign = newAssignRaw;
      }
    }

    const statusChanged = newStatus !== undefined && newStatus !== current.status;
    const assignChanged =
      newAssignRaw !== undefined && (current.assigned_user_id ?? null) !== (nextAssign ?? null);

    if (!statusChanged && !assignChanged && !comment) {
      res.status(400).json({ error: "No changes to apply" });
      return;
    }

    const dbClient = await client.connect();
    try {
      await dbClient.query("BEGIN");

      if (statusChanged) {
        await dbClient.query(
          `UPDATE service_requests SET status = $2::service_request_status, updated_at = now() WHERE id = $1`,
          [idParse.data, nextStatus],
        );
      }

      if (assignChanged) {
        await dbClient.query(
          `UPDATE service_requests SET assigned_user_id = $2, updated_at = now() WHERE id = $1`,
          [idParse.data, nextAssign],
        );
      }

      if (statusChanged) {
        await dbClient.query(
          `INSERT INTO request_activities (service_request_id, actor_user_id, type, message, meta)
           VALUES ($1, $2, 'STATUS_CHANGED'::request_activity_type, $3, $4::jsonb)`,
          [
            idParse.data,
            user.id,
            `Status changed from ${current.status} to ${nextStatus}.`,
            JSON.stringify({ from: current.status, to: nextStatus }),
          ],
        );
      }

      if (assignChanged) {
        const fromEmail = current.assigned_user_id ? await userEmailById(current.assigned_user_id) : null;
        const toEmail = nextAssign ? await userEmailById(nextAssign) : null;
        const msg =
          nextAssign === null
            ? fromEmail
              ? `Unassigned (was ${fromEmail}).`
              : "Assignee cleared."
            : toEmail
              ? `Assigned to ${toEmail}.`
              : "Technician assigned.";
        await dbClient.query(
          `INSERT INTO request_activities (service_request_id, actor_user_id, type, message, meta)
           VALUES ($1, $2, 'ASSIGNEE_CHANGED'::request_activity_type, $3, $4::jsonb)`,
          [
            idParse.data,
            user.id,
            msg,
            JSON.stringify({ from: current.assigned_user_id, to: nextAssign }),
          ],
        );
      }

      if (comment) {
        if (!statusChanged && !assignChanged) {
          await dbClient.query(`UPDATE service_requests SET updated_at = now() WHERE id = $1`, [idParse.data]);
        }
        await dbClient.query(
          `INSERT INTO request_activities (service_request_id, actor_user_id, type, message, meta)
           VALUES ($1, $2, 'COMMENT_ADDED'::request_activity_type, $3, NULL)`,
          [idParse.data, user.id, comment],
        );
      }

      const { rows: outRows } = await dbClient.query<{
        id: string;
        title: string;
        description: string | null;
        status: string;
        priority: string;
        customer_id: string;
        customer_name: string;
        assigned_user_id: string | null;
        assignee_email: string | null;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>(
        `SELECT sr.id, sr.title, sr.description, sr.status::text, sr.priority::text,
                sr.customer_id, c.name AS customer_name,
                sr.assigned_user_id, u.email AS assignee_email,
                sr.created_by::text, sr.created_at::text, sr.updated_at::text
         FROM service_requests sr
         INNER JOIN customers c ON c.id = sr.customer_id
         LEFT JOIN users u ON u.id = sr.assigned_user_id
         WHERE sr.id = $1`,
        [idParse.data],
      );

      await dbClient.query("COMMIT");
      const updated = outRows[0];
      if (!updated) {
        res.status(404).json({ error: "Service request not found" });
        return;
      }

      const { rows: actRows } = await client.query<{
        id: string;
        type: string;
        message: string | null;
        meta: unknown;
        created_at: string;
        actor_user_id: string | null;
        actor_email: string | null;
      }>(
        `SELECT ra.id, ra.type::text, ra.message, ra.meta, ra.created_at::text,
                ra.actor_user_id::text, au.email AS actor_email
         FROM request_activities ra
         LEFT JOIN users au ON au.id = ra.actor_user_id
         WHERE ra.service_request_id = $1
         ORDER BY ra.created_at DESC`,
        [idParse.data],
      );

      res.json({ serviceRequest: updated, activities: actRows });
    } catch (e) {
      await dbClient.query("ROLLBACK");
      throw e;
    } finally {
      dbClient.release();
    }
  } catch (e) {
    next(e);
  }
});

serviceRequestsRouter.delete("/:id", requireRole(managerRoles), async (req, res, next) => {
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
    const { rowCount } = await pool.query(`DELETE FROM service_requests WHERE id = $1`, [idParse.data]);
    if (!rowCount) {
      res.status(404).json({ error: "Service request not found" });
      return;
    }
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});
