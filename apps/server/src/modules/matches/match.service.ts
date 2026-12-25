import { processDelivery as engineProcess } from "../../engine/match.engine.js";
import {
  initialMatchState,
  oversToBowled,
  runRate,
  type DeliveryOutcome,
  type MatchState,
} from "../../engine/match.types.js";
import { matchRepository } from "./match.repository.js";
import { askRepository } from "../ask/ask.repository.js";
import { aiService, type InningsSummaryStats } from "../ai/ai.service.js";
import { commentaryRepository } from "../ai/commentary.repository.js";
import { toSharedBall } from "../realtime/socket.handlers.js";
import { eventPublisher } from "../realtime/event.publisher.js";
import { predictionService } from "../predictions/prediction.service.js";
import { notFound } from "../../shared/errors/AppError.js";
import type { Ball, InningsSummary, Match } from "@krikbuzz/shared";

function toSharedMatch(row: {
  id: string;
  team_a: string;
  team_b: string;
  status: string;
  state: Record<string, unknown>;
  last_seq: string;
  cycle?: number;
}): Match {
  return {
    id: row.id,
    teamA: row.team_a,
    teamB: row.team_b,
    status: row.status as Match["status"],
    state: row.state,
    lastSeq: Number(row.last_seq),
    cycle: row.cycle ?? 1,
  };
}

const DEMO_MATCH_ID = "demo";
const DEMO_TEAMS: [string, string] = ["India", "Australia"];

async function generateCommentaryAsync(
  matchId: string,
  ball: Ball,
  context: {
    scoreAfter: number;
    wicketsAfter: number;
    oversAfter: string;
    batTeam: string;
    bowlTeam: string;
  }
) {
  try {
    const text = await aiService.generateBallCommentary(ball, context);
    await commentaryRepository.saveCommentary(matchId, ball.seq, text, "ready");
    eventPublisher.publishCommentary(matchId, ball.seq, text);
  } catch (err) {
    console.error("[ai:commentary] failed:", err);
  }
}

async function generateInningsSummaryAsync(
  matchId: string,
  cycle: number,
  innings: 1 | 2,
  team: string,
  runs: number,
  wickets: number,
  legalBalls: number
) {
  try {
    const [batters, bowlers, bounds, bigOver] = await Promise.all([
      askRepository.batterStats(matchId, cycle, innings),
      askRepository.bowlerStats(matchId, cycle, innings),
      askRepository.boundaries(matchId, cycle, innings),
      askRepository.biggestOver(matchId, cycle, innings),
    ]);

    const stats: InningsSummaryStats = {
      team,
      innings,
      runs,
      wickets,
      overs: oversToBowled(legalBalls),
      runRate: Number(runRate(runs, legalBalls).toFixed(2)),
      fours: bounds.fours,
      sixes: bounds.sixes,
      extras: bounds.extras,
      topScorer: batters[0]
        ? { batter: batters[0].batter, runs: batters[0].runs, balls: batters[0].balls }
        : null,
      bestBowler: bowlers[0]
        ? {
            bowler: bowlers[0].bowler,
            wickets: bowlers[0].wickets,
            runs: bowlers[0].runs_conceded,
          }
        : null,
      biggestOver: bigOver ? { over: bigOver.over_number, runs: bigOver.runs } : null,
    };

    const highlights = await aiService.generateInningsSummary(stats);
    const saved = await commentaryRepository.saveInningsSummary(
      matchId,
      cycle,
      innings,
      highlights,
      stats as unknown as Record<string, unknown>
    );
    eventPublisher.publishSummary(matchId, saved);
  } catch (err) {
    console.error("[ai:summary] failed:", err);
  }
}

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

  async processDelivery(
    matchId: string,
    outcome: DeliveryOutcome
  ): Promise<Ball> {
    const tx = await matchRepository.withTransaction(async (client) => {
      const match = await matchRepository.getMatchForUpdate(client, matchId);
      if (!match) throw notFound(`Match ${matchId} not found`);

      let prevState = match.state as unknown as MatchState;
      let cycle = match.cycle ?? 1;
      let looped = false;

      if (matchId === DEMO_MATCH_ID && prevState.status === "completed") {
        prevState = initialMatchState(...DEMO_TEAMS);
        cycle += 1;
        looped = true;
      }

      const prevInningsNum = prevState.currentInnings;
      const prevInn = prevState.innings[prevInningsNum - 1]!;
      const prevLegal = prevInn.legalBalls;
      const nextSeq = Number(match.last_seq) + 1;

      const { ball, state: newState } = engineProcess(
        prevState,
        outcome,
        nextSeq
      );

      const row = await matchRepository.insertBall(client, {
        match_id: matchId,
        cycle,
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
        newState.status,
        cycle
      );

      const innIdx = prevInningsNum - 1;
      const newInn = newState.innings[innIdx]!;
      let completedOver: { innings: number; over: number } | null = null;
      if (
        Math.floor(newInn.legalBalls / 6) > Math.floor(prevLegal / 6) &&
        newInn.legalBalls > 0
      ) {
        completedOver = {
          innings: prevInningsNum,
          over: Math.floor(newInn.legalBalls / 6) - 1,
        };
      }

      let completedInnings: {
        innings: 1 | 2;
        team: string;
        runs: number;
        wickets: number;
        legalBalls: number;
      } | null = null;
      if (
        (prevInningsNum === 1 && newState.currentInnings === 2) ||
        (prevState.status !== "completed" && newState.status === "completed")
      ) {
        completedInnings = {
          innings: prevInningsNum,
          team: prevState.batTeam[innIdx],
          runs: newInn.runs,
          wickets: newInn.wickets,
          legalBalls: newInn.legalBalls,
        };
      }

      return {
        row,
        cycle,
        looped,
        completedOver,
        completedInnings,
        commentaryCtx: {
          scoreAfter: ball.scoreAfter,
          wicketsAfter: ball.wicketsAfter,
          oversAfter: ball.oversAfter,
          batTeam: prevState.batTeam[innIdx],
          bowlTeam: prevState.bowlTeam[innIdx],
        },
      };
    });

    const shared = toSharedBall(tx.row);
    eventPublisher.publishBall(matchId, shared);

    // Non-blocking AI commentary (never slows down live feed)
    void generateCommentaryAsync(matchId, shared, tx.commentaryCtx);

    if (tx.completedOver) {
      predictionService
        .scoreCompletedOver(
          matchId,
          tx.cycle,
          tx.completedOver.innings,
          tx.completedOver.over
        )
        .catch((err) => console.error("[predictions] scoring failed:", err));
    }

    if (tx.completedInnings) {
      const ci = tx.completedInnings;
      void generateInningsSummaryAsync(
        matchId,
        tx.cycle,
        ci.innings,
        ci.team,
        ci.runs,
        ci.wickets,
        ci.legalBalls
      );
    }

    if (tx.looped && tx.cycle > 2) {
      matchRepository
        .pruneOldBalls(matchId, tx.cycle - 1)
        .catch((err) => console.error("[demo] prune failed:", err));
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

  async getSummaries(matchId: string): Promise<InningsSummary[]> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);
    return commentaryRepository.listInningsSummaries(matchId, match.cycle ?? 1);
  },

  async getScorecard(matchId: string) {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);
    const state = match.state as unknown as MatchState;
    const cycle = match.cycle ?? 1;
    const inningsNumbers: Array<1 | 2> =
      state.currentInnings === 2 ? [1, 2] : [1];

    const innings = await Promise.all(
      inningsNumbers.map(async (n) => {
        const [batters, bowlers, bounds] = await Promise.all([
          askRepository.batterStats(matchId, cycle, n),
          askRepository.bowlerStats(matchId, cycle, n),
          askRepository.boundaries(matchId, cycle, n),
        ]);
        const s = state.innings[n - 1]!;
        return {
          innings: n,
          team: state.batTeam[n - 1],
          bowlTeam: state.bowlTeam[n - 1],
          runs: s.runs,
          wickets: s.wickets,
          overs: oversToBowled(s.legalBalls),
          runRate: Number(runRate(s.runs, s.legalBalls).toFixed(2)),
          fours: bounds.fours,
          sixes: bounds.sixes,
          extras: bounds.extras,
          batters: batters.map((b) => ({
            batter: b.batter,
            runs: b.runs,
            balls: b.balls,
            fours: b.fours,
            sixes: b.sixes,
            strikeRate:
              b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
            out: b.out,
          })),
          bowlers: bowlers.map((b) => ({
            bowler: b.bowler,
            overs: oversToBowled(b.legal_balls),
            runs: b.runs_conceded,
            wickets: b.wickets,
            economy:
              b.legal_balls > 0
                ? Number(runRate(b.runs_conceded, b.legal_balls).toFixed(2))
                : 0,
          })),
        };
      })
    );

    return { matchId, cycle, currentInnings: state.currentInnings, innings };
  },
};
