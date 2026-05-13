import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import request from "supertest";

import { createApp } from "./createApp.js";
import { pool } from "./db/pool.js";
import { runMigrations } from "./db/migrate.js";
import { seedDatabase } from "./db/seed.js";

const ready = Boolean(pool && process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16);
const d = ready ? describe : describe.skip;

d("API integration (auth + CRUD)", () => {
  const app = createApp();

  before(async () => {
    await runMigrations(pool!);
    await seedDatabase(pool!);
  });

  it("rejects /api/me without a session cookie", async () => {
    await request(app).get("/api/me").expect(401);
  });

  it("logs in, sets cookie, and returns the manager from /api/me", async () => {
    const agent = request.agent(app);
    const login = await agent
      .post("/api/auth/login")
      .send({ email: "manager@example.com", password: "password123" })
      .expect(200);
    assert.equal(login.body?.user?.role, "MANAGER");
    const me = await agent.get("/api/me").expect(200);
    assert.equal(me.body?.user?.email, "manager@example.com");
  });

  it("allows a manager to create a customer (authenticated CRUD)", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: "manager@example.com", password: "password123" });
    const res = await agent
      .post("/api/customers")
      .send({ name: "API Test Customer", email: "api-test-customer@example.com" })
      .expect(201);
    assert.ok(res.body?.customer?.id);
    assert.equal(res.body?.customer?.name, "API Test Customer");
  });

  it("returns 403 when a technician tries to create a customer", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: "tech@example.com", password: "password123" });
    await agent
      .post("/api/customers")
      .send({ name: "Should Fail", email: "fail@example.com" })
      .expect(403);
  });

  it("lists service requests with optional status filter", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: "manager@example.com", password: "password123" });
    const cust = await agent
      .post("/api/customers")
      .send({ name: "SR Filter Customer", email: "sr-filter@example.com" })
      .expect(201);
    const customerId = cust.body.customer.id as string;
    await agent
      .post("/api/service-requests")
      .send({ customerId, title: "Filter test job", priority: "NORMAL" })
      .expect(201);
    const all = await agent.get("/api/service-requests").expect(200);
    assert.ok(Array.isArray(all.body?.serviceRequests));
    const open = await agent.get("/api/service-requests?status=OPEN").expect(200);
    assert.ok(open.body?.serviceRequests?.length >= 1);
    assert.ok(open.body.serviceRequests.every((r: { status: string }) => r.status === "OPEN"));
  });

  it("returns dashboard counts for an authenticated user", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: "admin@example.com", password: "password123" });
    const res = await agent.get("/api/dashboard/counts").expect(200);
    assert.equal(typeof res.body?.open, "number");
    assert.equal(typeof res.body?.urgent, "number");
    assert.equal(typeof res.body?.completed, "number");
  });
});
