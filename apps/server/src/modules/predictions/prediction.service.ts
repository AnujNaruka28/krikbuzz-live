import { predictionRepository } from "./prediction.repository.js";
import { matchRepository } from "../matches/match.repository.js";
import { badRequest, conflict, notFound } from "../../shared/errors/AppError.js";
import {
  BALLS_PER_OVER,
  MAX_OVERS,
  type MatchState,
} from "../../engine/match.types.js";
import type { CreatePredictionInput, LeaderboardEntry } from "./prediction.dto.js";

const BUCKET_ORDER = ["0-5", "6-10", "11+"] as const;

function bucketForRuns(runs: number): string {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

function pointsFor(predicted: string, actualRuns: number): number {
  const actual = bucketForRuns(actualRuns);
  if (predicted === actual) return 10;
  const d = Math.abs(BUCKET_ORDER.indexOf(predicted as never) - BUCKET_ORDER.indexOf(actual as never));
  return d === 1 ? 3 : 0;
}

/** Current over index (0-based) and whether that over has started. */
function currentOver(state: MatchState) {
  const inn = state.innings[state.currentInnings - 1]!;
  return Math.min(Math.floor(inn.legalBalls / BALLS_PER_OVER), MAX_OVERS - 1);
}

export const predictionService = {
  /**
   * Submit a prediction for an upcoming over. Rejects overs that have
   * already started or finished, and duplicate predictions.
   */
  async submit(
    userId: string,
    matchId: string,
    input: CreatePredictionInput
  ) {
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

    const cur = currentOver(state);
    if (input.over < cur) {
      throw badRequest("That over has already started");
    }
    if (input.over >= MAX_OVERS) {
      throw badRequest("Invalid over number");
    }
    if (input.over > cur) {
      throw badRequest("You can only predict the next over");
    }

    const existing = await predictionRepository.getForOver(
      userId,
      matchId,
      input.innings,
      input.over
    );
    if (existing) throw conflict("You already predicted this over");

    const row = await predictionRepository.insert(
      userId,
      matchId,
      input.innings,
      input.over,
      input.bucket
    );
    if (!row) throw conflict("You already predicted this over");
    return row;
  },

  /**
   * Score all unscored predictions for a completed over.
   * Called by matchService when an over boundary is crossed.
   */
  async scoreCompletedOver(
    matchId: string,
    innings: number,
    overNumber: number
  ) {
    const runs = await this.overRuns(matchId, innings, overNumber);
    const preds = await predictionRepository.getUnscoredForOver(
      matchId,
      innings,
      overNumber
    );
    for (const p of preds) {
      await predictionRepository.setPoints(p.id, pointsFor(p.bucket, runs));
    }
  },

  async overRuns(matchId: string, innings: number, overNumber: number) {
    return predictionRepository.overRuns(matchId, innings, overNumber);
  },

  async leaderboard(matchId: string): Promise<LeaderboardEntry[]> {
    const rows = await predictionRepository.leaderboard(matchId);
    return rows.map((r: Record<string, unknown>) => ({
      userId: r.user_id as string,
      name: r.name as string,
      points: r.points as number,
      correct: r.correct as number,
      near: r.near as number,
    }));
  },
};
