import bcrypt from "bcryptjs";
import type pg from "pg";

const SEED_USERS: { email: string; password: string; role: string }[] = [
  { email: "admin@example.com", password: "password123", role: "ADMIN" },
  { email: "manager@example.com", password: "password123", role: "MANAGER" },
  { email: "tech@example.com", password: "password123", role: "TECH" },
];

export async function seedDatabase(pool: pg.Pool): Promise<void> {
  await pool.query(
    `INSERT INTO departments (id, name)
     VALUES ('00000000-0000-4000-8000-000000000001', 'Default')
     ON CONFLICT (name) DO NOTHING`,
  );

  for (const u of SEED_USERS) {
    const hash = bcrypt.hashSync(u.password, 10);
    await pool.query(
      `INSERT INTO users (email, password_hash, role)
       VALUES ($1, $2, $3::user_role)
       ON CONFLICT (email) DO NOTHING`,
      [u.email, hash, u.role],
    );
  }
}
