import { pool } from "../../infrastructure/db/pool.js";
import { chatQueries } from "./chat.queries.js";

export interface ChatRow {
  id: string;
  user_id: string;
  match_id: string;
  name?: string;
  text: string;
  moderation_status: string;
  created_at: Date;
}

export const chatRepository = {
  async insert(
    userId: string,
    matchId: string,
    text: string,
    status: "approved" | "blocked"
  ): Promise<ChatRow> {
    const { rows } = await pool.query<ChatRow>(chatQueries.insertMessage, [
      userId,
      matchId,
      text,
      status,
    ]);
    return rows[0];
  },

  async listRecent(matchId: string, limit = 50): Promise<ChatRow[]> {
    const { rows } = await pool.query<ChatRow>(chatQueries.listMessages, [
      matchId,
      limit,
    ]);
    return rows.reverse();
  },
};
