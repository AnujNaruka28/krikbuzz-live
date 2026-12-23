import { askRepository } from "./ask.repository.js";
import { matchRepository } from "../matches/match.repository.js";
import { notFound } from "../../shared/errors/AppError.js";
import {
  BALLS_PER_OVER,
  MAX_LEGAL_BALLS,
  oversToBowled,
  runRate,
  type InningsState,
  type MatchState,
} from "../../engine/match.types.js";

function inn(state: MatchState, n: 1 | 2): InningsState {
  return state.innings[n - 1]!;
}

function oversRemaining(inns: InningsState): number {
  return Math.max(0, MAX_LEGAL_BALLS - inns.legalBalls) / BALLS_PER_OVER;
}

export const askService = {
  /**
   * Deterministic, grounded Q&A. Every number comes from stored match
   * state or ball rows — never invented. Falls back to a refusal for
   * questions the data cannot answer. The LLM layer (Phase 8) will wrap
   * this with the same facts as context.
   */
  async ask(matchId: string, question: string): Promise<{ answer: string }> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);
    const state = match.state as unknown as MatchState;
    const q = question.toLowerCase();
    const cur = inn(state, state.currentInnings);
    const prev = state.innings[0]!;
    const batting = state.batTeam[state.currentInnings - 1];
    const bowling = state.bowlTeam[state.currentInnings - 1];

    // --- score / runs ---
    if (/\b(score|runs?|total)\b/.test(q) && /what|how|current|score/.test(q)) {
      return {
        answer: `${batting} are ${cur.runs}/${cur.wickets} after ${oversToBowled(cur.legalBalls)} overs in innings ${state.currentInnings}.`,
      };
    }

    // --- who will win ---
    if (/who.*win|will .* win|match.*result/.test(q)) {
      if (state.status === "completed" && state.result) {
        return { answer: state.result };
      }
      if (state.currentInnings === 2 && state.target !== null) {
        const need = state.target - cur.runs;
        const ballsLeft = MAX_LEGAL_BALLS - cur.legalBalls;
        return {
          answer: `Too early to call — ${batting} need ${need} run${need === 1 ? "" : "s"} from ${ballsLeft} ball${ballsLeft === 1 ? "" : "s"}.`,
        };
      }
      return {
        answer: `Too early to call — ${batting} are ${cur.runs}/${cur.wickets} in innings ${state.currentInnings} with ${oversRemaining(cur)} overs left.`,
      };
    }

    // --- target / required ---
    if (/target|need|require|chase/.test(q)) {
      if (state.currentInnings === 1) {
        return {
          answer: `${batting} are still batting in innings 1 — no target yet. They've scored ${cur.runs}/${cur.wickets} in ${oversToBowled(cur.legalBalls)} overs.`,
        };
      }
      const need = state.target! - cur.runs;
      const ballsLeft = MAX_LEGAL_BALLS - cur.legalBalls;
      return {
        answer: `${batting} need ${need} run${need === 1 ? "" : "s"} from ${ballsLeft} ball${ballsLeft === 1 ? "" : "s"} (${oversRemaining(cur)} overs) to win. Current score: ${cur.runs}/${cur.wickets}.`,
      };
    }

    // --- wickets ---
    if (/wicket|wickets|fallen|out\b/.test(q)) {
      return {
        answer: `${batting} have lost ${cur.wickets} wicket${cur.wickets === 1 ? "" : "s"} in innings ${state.currentInnings} (${cur.runs} runs).`,
      };
    }

    // --- overs ---
    if (/over|overs|over(s)? left|remaining/.test(q)) {
      return {
        answer: `${oversToBowled(cur.legalBalls)} overs bowled in innings ${state.currentInnings}; ${oversRemaining(cur)} overs remaining.`,
      };
    }

    // --- run rate ---
    if (/run ?rate|rr\b|crr\b/.test(q)) {
      const rr = runRate(cur.runs, cur.legalBalls);
      return {
        answer: `Current run rate is ${rr.toFixed(2)} (${cur.runs} runs from ${cur.legalBalls} legal balls).`,
      };
    }

    // --- top scorer ---
    if (/top scorer|highest scorer|most runs|who.*(scor|bat)/.test(q)) {
      const top = await askRepository.topScorer(matchId, state.currentInnings);
      if (!top) {
        return { answer: "No batting data recorded yet for this innings." };
      }
      return {
        answer: `Top scorer in innings ${state.currentInnings} is ${top.batter} with ${top.runs} run${top.runs === 1 ? "" : "s"}.`,
      };
    }

    // --- best bowler ---
    if (/best bowl|wicket.*bowl|bowler.*wicket/.test(q)) {
      const best = await askRepository.bestBowler(matchId, state.currentInnings);
      if (!best) {
        return { answer: "No bowling data recorded yet for this innings." };
      }
      return {
        answer: `Best bowler in innings ${state.currentInnings} is ${best.bowler} with ${best.wickets} wicket${best.wickets === 1 ? "" : "s"} (${best.runs_conceded} runs conceded).`,
      };
    }

    // --- first innings score ---
    if (/first innings|innings 1|previous innings/.test(q) && state.currentInnings === 2) {
      return {
        answer: `First innings: ${prev.runs}/${prev.wickets} in ${oversToBowled(prev.legalBalls)} overs. ${batting} need ${state.target! - cur.runs} more to win.`,
      };
    }

    // --- last ball ---
    if (/last ball|latest ball|what just happened|last over/.test(q)) {
      const rows = await askRepository.recentBalls(matchId, 1);
      const b = rows[0] as Record<string, unknown> | undefined;
      if (!b) return { answer: "No balls have been bowled yet." };
      const runs = Number(b.total_runs);
      const desc = b.is_wicket ? "a wicket fell" : `${runs} run${runs === 1 ? "" : "s"} scored`;
      return {
        answer: `Last ball: over ${Number(b.over_number) + 1}, ball ${b.ball_number} — ${desc}${b.batter ? ` off ${b.batter}` : ""}.`,
      };
    }

    // --- who is batting/bowling ---
    if (/who.*bat|batting|striker/.test(q)) {
      return { answer: `${batting} are batting against ${bowling} in innings ${state.currentInnings}.` };
    }
    if (/who.*bowl|bowling/.test(q)) {
      return { answer: `${bowling} are bowling to ${batting} in innings ${state.currentInnings}.` };
    }

    return {
      answer:
        "I can answer questions about the live score, target, required runs, overs remaining, run rate, top scorer and best bowler — all from recorded match data. Try asking one of those.",
    };
  },
};
