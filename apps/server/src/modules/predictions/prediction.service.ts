import { predictionRepository, type PredictionRow } from "./prediction.repository.js";
import { matchRepository } from "../matches/match.repository.js";
import { badRequest, conflict, notFound } from "../../shared/errors/AppError.js";
import {
  BALLS_PER_OVER,
  MAX_OVERS,
  type MatchState,
} from "../../engine/match.types.js";
import type { CreatePredictionInput, LeaderboardEntry } from "./prediction.dto.js";
import type { Prediction } from "@krikbuzz/shared";

const BUCKET_ORDER = ["0-5", "6-10", "11+"] as const;

export function bucketForRuns(runs: number): "0-5" | "6-10" | "11+" {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function pointsForPrediction(predicted: string, actualRuns: number): number {
  const actual = bucketForRuns(actualRuns);
  if (predicted === actual) return 10;
  const d = Math.abs(
    BUCKET_ORDER.indexOf(predicted as (typeof BUCKET_ORDER)[number]) -
      BUCKET_ORDER.indexOf(actual)
  );
  return d === 1 ? 3 : 0;
}

/**
 * Returns the next predictable over (0-indexed) for the current innings,
 * or null if no upcoming over remains in this innings.
 *
 * - Before over N starts (legalBalls % 6 === 0): over N is open.
 * - Once over N has started (legalBalls % 6 > 0): over N is LOCKED, and
 *   over N + 1 (the next over) is open.
 */
export function getPredictableOver(state: MatchState): number | null {
  if (state.status !== "live") return null;
  const inn = state.innings[state.currentInnings - 1]!;
  const startedOvers = Math.floor(inn.legalBalls / BALLS_PER_OVER);
  const inProgress = inn.legalBalls % BALLS_PER_OVER > 0;
  const openOver = inProgress ? startedOvers + 1 : startedOvers;
  return openOver < MAX_OVERS ? openOver : null;
}

function toPrediction(row: PredictionRow): Prediction {
  return {
    id: row.id,
    userId: row.user_id,
    matchId: row.match_id,
    innings: row.innings,
    over: row.over_number,
    bucket: row.bucket as Prediction["bucket"],
    points: row.points,
    scored: row.scored,
  };
}

export const predictionService = {
  /**
   * Submit a prediction for the upcoming over. Rejects overs that have
   * already started or finished (400), future overs beyond the next (400),
   * and duplicate predictions (409).
   */
  async submit(
    userId: string,
    matchId: string,
    input: CreatePredictionInput
  ): Promise<Prediction> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);

    const state = match.state as unknown as MatchState;
    if (state.status !== "live") {
      throw badRequest("Match is not live");
    }
    if (input.innings !== state.currentInnings) {
      throw badRequest(
        `Predictions are only open for innings ${state.currentInnings}`
      );
    }

    const openOver = getPredictableOver(state);
    if (openOver === null) {
      throw badRequest("No upcoming overs left to predict in this innings");
    }
    if (input.over < openOver) {
      throw badRequest("That over has already started and is locked");
    }
    if (input.over > openOver) {
      throw badRequest(`You can only predict the next over (over ${openOver + 1})`);
    }

    const cycle = match.cycle ?? 1;
    const existing = await predictionRepository.getForOver(
      userId,
      matchId,
      cycle,
      input.innings,
      input.over
    );
    if (existing) throw conflict("You already predicted this over");

    const row = await predictionRepository.insert(
      userId,
      matchId,
      cycle,
      input.innings,
      input.over,
      input.bucket
    );
    if (!row) throw conflict("You already predicted this over");
    return toPrediction(row);
  },

  async mine(userId: string, matchId: string) {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);
    const state = match.state as unknown as MatchState;
    const rows = await predictionRepository.listMine(
      userId,
      matchId,
      match.cycle ?? 1
    );
    return {
      innings: state.currentInnings,
      openOver: getPredictableOver(state),
      predictions: rows.map(toPrediction),
    };
  },

  async scoreCompletedOver(
    matchId: string,
    cycle: number,
    innings: number,
    overNumber: number
  ) {
    const runs = await predictionRepository.overRuns(
      matchId,
      cycle,
      innings,
      overNumber
    );
    const preds = await predictionRepository.getUnscoredForOver(
      matchId,
      cycle,
      innings,
      overNumber
    );
    for (const p of preds) {
      await predictionRepository.setPoints(
        p.id,
        pointsForPrediction(p.bucket, runs)
      );
    }
  },

  async leaderboard(matchId: string): Promise<LeaderboardEntry[]> {
    const rows = await predictionRepository.leaderboard(matchId);
    return rows.map((r: Record<string, unknown>) => ({
      userId: r.user_id as string,
      name: r.name as string,
      points: Number(r.points),
      correct: Number(r.correct),
      near: Number(r.near),
    }));
  },
};
