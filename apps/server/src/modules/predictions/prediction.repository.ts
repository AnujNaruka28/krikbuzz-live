import { pool } from "../../infrastructure/db/pool.js";
import { predictionQueries } from "./prediction.queries.js";

export interface PredictionRow {
  id: string;
  user_id: string;
  match_id: string;
  cycle: number;
  innings: number;
  over_number: number;
  bucket: string;
  points: number;
  scored: boolean;
}

export const predictionRepository = {
  async insert(
    userId: string,
    matchId: string,
    cycle: number,
    innings: number,
    overNumber: number,
    bucket: string
  ): Promise<PredictionRow | null> {
    const { rows } = await pool.query<PredictionRow>(
      predictionQueries.insertPrediction,
      [userId, matchId, cycle, innings, overNumber, bucket]
    );
    return rows[0] ?? null;
  },

  async getForOver(
    userId: string,
    matchId: string,
    cycle: number,
    innings: number,
    overNumber: number
  ): Promise<PredictionRow | null> {
    const { rows } = await pool.query<PredictionRow>(
      predictionQueries.getPrediction,
      [userId, matchId, cycle, innings, overNumber]
    );
    return rows[0] ?? null;
  },

  async listMine(userId: string, matchId: string, cycle: number): Promise<PredictionRow[]> {
    const { rows } = await pool.query<PredictionRow>(predictionQueries.listMine, [
      userId,
      matchId,
      cycle,
    ]);
    return rows;
  },

  async getUnscoredForOver(
    matchId: string,
    cycle: number,
    innings: number,
    overNumber: number
  ) {
    const { rows } = await pool.query(predictionQueries.getPredictionsForOver, [
      matchId,
      cycle,
      innings,
      overNumber,
    ]);
    return rows as Array<{ id: string; user_id: string; bucket: string }>;
  },

  async overRuns(matchId: string, cycle: number, innings: number, overNumber: number) {
    const { rows } = await pool.query<{ runs: number }>(
      predictionQueries.overRuns,
      [matchId, cycle, innings, overNumber]
    );
    return rows[0]?.runs ?? 0;
  },

  async setPoints(id: string, points: number) {
    await pool.query(predictionQueries.scorePrediction, [id, points]);
  },

  async leaderboard(matchId: string) {
    const { rows } = await pool.query(predictionQueries.leaderboard, [matchId]);
    return rows;
  },
};
