import { pool } from "../../infrastructure/db/pool.js";
import { askQueries } from "./ask.queries.js";

export interface BatterStatRow {
  batter: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
}

export interface BowlerStatRow {
  bowler: string;
  legal_balls: number;
  runs_conceded: number;
  wickets: number;
}

export interface BoundaryStatsRow {
  fours: number;
  sixes: number;
  extras: number;
  total_balls: number;
}

export const askRepository = {
  async batterStats(
    matchId: string,
    cycle: number,
    innings: number
  ): Promise<BatterStatRow[]> {
    const { rows } = await pool.query<BatterStatRow>(askQueries.batterStats, [
      matchId,
      cycle,
      innings,
    ]);
    return rows;
  },

  async bowlerStats(
    matchId: string,
    cycle: number,
    innings: number
  ): Promise<BowlerStatRow[]> {
    const { rows } = await pool.query<BowlerStatRow>(askQueries.bowlerStats, [
      matchId,
      cycle,
      innings,
    ]);
    return rows;
  },

  async boundaries(
    matchId: string,
    cycle: number,
    innings: number
  ): Promise<BoundaryStatsRow> {
    const { rows } = await pool.query<BoundaryStatsRow>(askQueries.boundaries, [
      matchId,
      cycle,
      innings,
    ]);
    return rows[0] ?? { fours: 0, sixes: 0, extras: 0, total_balls: 0 };
  },

  async biggestOver(
    matchId: string,
    cycle: number,
    innings: number
  ): Promise<{ over_number: number; runs: number } | null> {
    const { rows } = await pool.query<{ over_number: number; runs: number }>(
      askQueries.biggestOver,
      [matchId, cycle, innings]
    );
    return rows[0] ?? null;
  },

  async recentBalls(matchId: string, cycle: number, limit = 6) {
    const { rows } = await pool.query(askQueries.recentBalls, [
      matchId,
      cycle,
      limit,
    ]);
    return rows as Array<{
      over_number: number;
      ball_number: number;
      bat_runs: number;
      extra_type: string | null;
      extra_runs: number;
      total_runs: number;
      is_wicket: boolean;
      batter: string | null;
      bowler: string | null;
    }>;
  },
};
