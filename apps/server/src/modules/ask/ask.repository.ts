import { pool } from "../../infrastructure/db/pool.js";
import { askQueries } from "./ask.queries.js";

export interface TopScorerRow {
  batter: string;
  runs: number;
  wickets?: number;
}

export const askRepository = {
  async topScorer(matchId: string, innings: number) {
    const { rows } = await pool.query<TopScorerRow>(askQueries.topScorer, [
      matchId,
      innings,
    ]);
    return rows[0] ?? null;
  },

  async bestBowler(matchId: string, innings: number) {
    const { rows } = await pool.query(askQueries.bestBowler, [matchId, innings]);
    return rows[0] ?? null;
  },

  async recentBalls(matchId: string, limit = 12) {
    const { rows } = await pool.query(askQueries.recentBalls, [matchId, limit]);
    return rows;
  },
};
