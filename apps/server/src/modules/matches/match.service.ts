import { processDelivery as engineProcess } from "../../engine/match.engine.js";
import {
  initialMatchState,
  type DeliveryOutcome,
  type MatchState,
} from "../../engine/match.types.js";
import { matchRepository } from "./match.repository.js";
import { toSharedBall } from "../realtime/socket.handlers.js";
import { eventPublisher } from "../realtime/event.publisher.js";
import { predictionService } from "../predictions/prediction.service.js";
import { notFound } from "../../shared/errors/AppError.js";
import type { Ball, Match } from "@krikbuzz/shared";

function toSharedMatch(row: {
  id: string;
  team_a: string;
  team_b: string;
  status: string;
  state: Record<string, unknown>;
  last_seq: string;
}): Match {
  return {
    id: row.id,
    teamA: row.team_a,
    teamB: row.team_b,
    status: row.status as Match["status"],
    state: row.state,
    lastSeq: Number(row.last_seq),
  };
}

const DEMO_MATCH_ID = "demo";
const DEMO_TEAMS: [string, string] = ["India", "Australia"];

export const matchService = {
  demoMatchId: DEMO_MATCH_ID,

  async ensureDemoMatch() {
    const existing = await matchRepository.getMatch(DEMO_MATCH_ID);
    if (existing) return existing;
    const state = initialMatchState(...DEMO_TEAMS);
    await matchRepository.ensureDemoMatch(
      DEMO_MATCH_ID,
      DEMO_TEAMS[0],
      DEMO_TEAMS[1],
      state as unknown as Record<string, unknown>
    );
    return matchRepository.getMatch(DEMO_MATCH_ID);
  },

  /**
   * Core pipeline: lock match row -> engine -> insert ball -> update state
   * -> commit -> publish. The event is only published after COMMIT.
   */
  async processDelivery(
    matchId: string,
    outcome: DeliveryOutcome
  ): Promise<Ball> {
    const { row, completedOver } = await matchRepository.withTransaction(
      async (client) => {
        const match = await matchRepository.getMatchForUpdate(client, matchId);
        if (!match) throw notFound(`Match ${matchId} not found`);

        const prevState = match.state as unknown as MatchState;
        const prevInn = prevState.innings[prevState.currentInnings - 1]!;
        const prevLegal = prevInn.legalBalls;
        const nextSeq = Number(match.last_seq) + 1;

        const { ball, state: newState } = engineProcess(
          prevState,
          outcome,
          nextSeq
        );

        const row = await matchRepository.insertBall(client, {
          match_id: matchId,
          seq: String(nextSeq),
          innings: ball.innings,
          over_number: ball.overNumber,
          ball_number: ball.ballNumber,
          bat_runs: ball.batRuns,
          extra_type: ball.extraType,
          extra_runs: ball.extraRuns,
          total_runs: ball.totalRuns,
          is_legal: ball.isLegal,
          is_wicket: ball.isWicket,
          batter: ball.batter,
          bowler: ball.bowler,
        });

        await matchRepository.updateMatchState(
          client,
          matchId,
          newState as unknown as Record<string, unknown>,
          nextSeq,
          newState.status
        );

        // Detect an over boundary: legal balls crossed a multiple of 6.
        const innIdx = prevState.currentInnings - 1;
        const newInn = newState.innings[innIdx]!;
        let completedOver: { innings: number; over: number } | null = null;
        if (
          Math.floor(newInn.legalBalls / 6) > Math.floor(prevLegal / 6) &&
          newInn.legalBalls > 0
        ) {
          completedOver = {
            innings: prevState.currentInnings,
            over: Math.floor(newInn.legalBalls / 6) - 1,
          };
        }

        return { row, completedOver };
      }
    );

    const shared = toSharedBall(row);
    eventPublisher.publishBall(matchId, shared);

    // Score predictions for the over that just finished (post-commit,
    // so the ball rows are visible).
    if (completedOver) {
      predictionService
        .scoreCompletedOver(
          matchId,
          completedOver.innings,
          completedOver.over
        )
        .catch((err) => console.error("[predictions] scoring failed:", err));
    }

    return shared;
  },

  async listMatches(): Promise<Match[]> {
    const rows = await matchRepository.listMatches();
    return rows.map(toSharedMatch);
  },

  async getMatch(matchId: string): Promise<Match> {
    const row = await matchRepository.getMatch(matchId);
    if (!row) throw notFound(`Match ${matchId} not found`);
    return toSharedMatch(row);
  },

  async getBallsSince(matchId: string, since: number): Promise<Ball[]> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);
    const rows = await matchRepository.listBallsSince(matchId, since);
    return rows.map(toSharedBall);
  },
};
