import type { PoolClient } from "pg";
import { pool } from "../../infrastructure/db/pool.js";
import { userQueries } from "./auth.queries.js";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash?: string;
  role: "fan" | "admin";
  created_at: Date;
}

export const authRepository = {
  async createUser(
    name: string,
    email: string,
    passwordHash: string,
    client?: PoolClient
  ): Promise<UserRow> {
    const db = client ?? pool;
    const { rows } = await db.query<UserRow>(userQueries.createUser, [
      name,
      email,
      passwordHash,
    ]);
    return rows[0];
  },

  async findByEmail(email: string): Promise<UserRow | null> {
    const { rows } = await pool.query<UserRow>(userQueries.findUserByEmail, [
      email,
    ]);
    return rows[0] ?? null;
  },

  async findById(id: string): Promise<UserRow | null> {
    const { rows } = await pool.query<UserRow>(userQueries.findUserById, [id]);
    return rows[0] ?? null;
  },
};
