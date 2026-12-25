import type { PoolClient } from "pg";
import { pool, withTransaction } from "../../infrastructure/db/pool.js";
import { matchQueries } from "./match.queries.js";

export interface MatchRow {
  id: string;
  team_a: string;
  team_b: string;
  status: "scheduled" | "live" | "innings_break" | "completed";
  state: Record<string, unknown>;
  last_seq: string; // BIGINT comes back as string
  cycle: number;
}

export interface BallRow {
  id: string;
  match_id: string;
  seq: string;
  innings: number;
  over_number: number;
  ball_number: number;
  bat_runs: number;
  extra_type: string | null;
  extra_runs: number;
  total_runs: number;
  is_legal: boolean;
  is_wicket: boolean;
  batter: string | null;
  bowler: string | null;
  commentary?: string | null;
  created_at: Date;
}

export const matchRepository = {
  async listMatches(): Promise<MatchRow[]> {
    const { rows } = await pool.query<MatchRow>(matchQueries.listMatches);
    return rows;
  },

  async getMatch(id: string): Promise<MatchRow | null> {
    const { rows } = await pool.query<MatchRow>(matchQueries.getMatch, [id]);
    return rows[0] ?? null;
  },

  async listBallsSince(matchId: string, since: number): Promise<BallRow[]> {
    const { rows } = await pool.query<BallRow>(matchQueries.listBallsSince, [
      matchId,
      since,
    ]);
    return rows;
  },

  async getLatestBalls(matchId: string, limit: number): Promise<BallRow[]> {
    const { rows } = await pool.query<BallRow>(matchQueries.getLatestBalls, [
      matchId,
      limit,
    ]);
    return rows.reverse();
  },

  async ensureDemoMatch(
    id: string,
    teamA: string,
    teamB: string,
    state: Record<string, unknown>
  ) {
    await pool.query(matchQueries.upsertDemoMatch, [
      id,
      teamA,
      teamB,
      JSON.stringify(state),
    ]);
  },

  // Used by matchService.processDelivery — must run inside withTransaction.
  async getMatchForUpdate(
    client: PoolClient,
    id: string
  ): Promise<MatchRow | null> {
    const { rows } = await client.query<MatchRow>(matchQueries.getMatchForUpdate, [
      id,
    ]);
    return rows[0] ?? null;
  },

  async insertBall(
    client: PoolClient,
    ball: Omit<BallRow, "id" | "created_at"> & { cycle: number }
  ) {
    const { rows } = await client.query<BallRow>(matchQueries.insertBall, [
      ball.match_id,
      ball.cycle,
      ball.seq,
      ball.innings,
      ball.over_number,
      ball.ball_number,
      ball.bat_runs,
      ball.extra_type,
      ball.extra_runs,
      ball.total_runs,
      ball.is_legal,
      ball.is_wicket,
      ball.batter,
      ball.bowler,
    ]);
    return rows[0];
  },

  async updateMatchState(
    client: PoolClient,
    id: string,
    state: Record<string, unknown>,
    lastSeq: number,
    status: string,
    cycle: number
  ) {
    await client.query(matchQueries.updateMatchState, [
      JSON.stringify(state),
      lastSeq,
      status,
      cycle,
      id,
    ]);
  },

  async pruneOldBalls(matchId: string, minCycleToKeep: number) {
    await pool.query(matchQueries.pruneOldBalls, [matchId, minCycleToKeep]);
  },

  withTransaction: <T>(fn: (client: PoolClient) => Promise<T>) =>
    withTransaction(fn),
};
