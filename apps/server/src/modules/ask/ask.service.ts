import { askRepository } from "./ask.repository.js";
import { matchRepository } from "../matches/match.repository.js";
import { aiService, type MatchFacts } from "../ai/ai.service.js";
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
  return Number(
    (Math.max(0, MAX_LEGAL_BALLS - inns.legalBalls) / BALLS_PER_OVER).toFixed(1)
  );
}

function buildDeterministicAnswer(question: string, facts: MatchFacts): string {
  const q = question.toLowerCase();

  if (
    /\b(umpire|weather|rain|temperature|pitch|toss|stadium|venue|crowd|attendance|referee|coach|salary|net worth|age|birthday|wife|height|world cup|2011|2019|2023|ipl|test match|odi|history|career|biography|president|prime minister|code|recipe)\b/.test(
      q
    )
  ) {
    return "I can only answer questions from this match's recorded ball-by-ball data (score, wickets, overs, run rate, target, batters, bowlers, boundaries, and recent balls). I don't have data to answer that.";
  }

  const matchedBatter = facts.batters.find((b) => {
    const lower = b.batter.toLowerCase();
    const last = lower.split(/\s+/).pop() ?? lower;
    return q.includes(lower) || (last.length >= 4 && q.includes(last));
  });
  if (
    matchedBatter &&
    /(run|scor|bat|strike|four|six|ball|out|how)/.test(q) &&
    !/top scorer|highest scorer|most runs/.test(q)
  ) {
    return `${matchedBatter.batter} has scored ${matchedBatter.runs} run${matchedBatter.runs === 1 ? "" : "s"} off ${matchedBatter.balls} ball${matchedBatter.balls === 1 ? "" : "s"} (${matchedBatter.fours} fours, ${matchedBatter.sixes} sixes, SR ${matchedBatter.strikeRate.toFixed(1)}) in innings ${facts.currentInnings}.`;
  }

  const matchedBowler = facts.bowlers.find((b) => {
    const lower = b.bowler.toLowerCase();
    const last = lower.split(/\s+/).pop() ?? lower;
    return q.includes(lower) || (last.length >= 4 && q.includes(last));
  });
  if (
    matchedBowler &&
    /(wicket|bowl|econ|run|over|how)/.test(q) &&
    !/best bowl|most wicket/.test(q)
  ) {
    return `${matchedBowler.bowler} has ${matchedBowler.wickets} wicket${matchedBowler.wickets === 1 ? "" : "s"} for ${matchedBowler.runs} runs in ${matchedBowler.overs} overs (economy ${matchedBowler.economy.toFixed(2)}) in innings ${facts.currentInnings}.`;
  }

  if (/top scorer|highest scorer|most runs|leading scorer|best bat/.test(q)) {
    const top = facts.batters[0];
    if (!top) return "No batting data recorded yet for this innings.";
    return `Top scorer in innings ${facts.currentInnings} is ${top.batter} with ${top.runs} run${top.runs === 1 ? "" : "s"} off ${top.balls} ball${top.balls === 1 ? "" : "s"} (${top.fours} fours, ${top.sixes} sixes, SR ${top.strikeRate.toFixed(1)}).`;
  }

  if (/best bowl|most wicket|top wicket|leading wicket|wicket.*bowl|bowler.*wicket/.test(q)) {
    const best = facts.bowlers[0];
    if (!best) return "No bowling data recorded yet for this innings.";
    return `Best bowler in innings ${facts.currentInnings} is ${best.bowler} with ${best.wickets} wicket${best.wickets === 1 ? "" : "s"} for ${best.runs} runs in ${best.overs} overs (economy ${best.economy.toFixed(2)}).`;
  }

  if (/six|sixes|6s/.test(q) && !/four|4s/.test(q)) {
    return `There have been ${facts.boundaries.sixes} six${facts.boundaries.sixes === 1 ? "" : "es"} in innings ${facts.currentInnings}.`;
  }
  if (/four|fours|4s/.test(q) && !/six|6s/.test(q)) {
    return `There have been ${facts.boundaries.fours} four${facts.boundaries.fours === 1 ? "" : "s"} in innings ${facts.currentInnings}.`;
  }
  if (/boundar|extras?/.test(q)) {
    return `In innings ${facts.currentInnings}: ${facts.boundaries.fours} fours, ${facts.boundaries.sixes} sixes, and ${facts.boundaries.extras} extra runs across ${facts.boundaries.totalBalls} deliveries.`;
  }

  if (/who.*win|will .* win|match.*result|who won/.test(q)) {
    if (facts.status === "completed" && facts.result) {
      return facts.result;
    }
    if (facts.currentInnings === 2 && facts.requiredRuns !== null) {
      return `I can't predict the winner — ${facts.battingTeam} need ${facts.requiredRuns} run${facts.requiredRuns === 1 ? "" : "s"} from ${facts.score.ballsRemaining} ball${facts.score.ballsRemaining === 1 ? "" : "s"} (RRR ${facts.requiredRunRate?.toFixed(2) ?? "0.00"}).`;
    }
    return `Too early to call — ${facts.battingTeam} are ${facts.score.runs}/${facts.score.wickets} in innings ${facts.currentInnings} with ${facts.score.oversRemaining} overs left.`;
  }

  if (/target|need|require|chase/.test(q)) {
    if (facts.currentInnings === 1 || facts.target === null || facts.requiredRuns === null) {
      return `${facts.battingTeam} are batting in innings 1 — no target set yet. Score: ${facts.score.runs}/${facts.score.wickets} in ${facts.score.overs} overs.`;
    }
    return `${facts.battingTeam} need ${facts.requiredRuns} run${facts.requiredRuns === 1 ? "" : "s"} from ${facts.score.ballsRemaining} ball${facts.score.ballsRemaining === 1 ? "" : "s"} (${facts.score.oversRemaining} overs) to reach ${facts.target}. Required run rate: ${facts.requiredRunRate?.toFixed(2) ?? "0.00"}.`;
  }

  if (/first innings|innings 1|previous innings/.test(q) && facts.firstInnings) {
    const f = facts.firstInnings;
    return `First innings: ${f.team} scored ${f.runs}/${f.wickets} in ${f.overs} overs (RR ${f.runRate.toFixed(2)}).`;
  }

  if (/last ball|latest ball|what just happened|recent/.test(q)) {
    const b = facts.recentBalls[0];
    if (!b) return "No balls have been bowled yet.";
    const desc = b.isWicket
      ? "a wicket fell"
      : `${b.runs} run${b.runs === 1 ? "" : "s"}${b.extraType ? ` (${b.extraType})` : ""}`;
    return `Last ball (${b.over}.${b.ball}): ${desc}${b.batter ? ` — ${b.batter}` : ""}${b.bowler ? ` facing ${b.bowler}` : ""}.`;
  }

  if (/run ?rate|\brr\b|\bcrr\b|\brrr\b/.test(q)) {
    const base = `Current run rate is ${facts.score.runRate.toFixed(2)} (${facts.score.runs} runs from ${facts.score.legalBalls} legal balls).`;
    if (facts.requiredRunRate !== null) {
      return `${base} Required run rate is ${facts.requiredRunRate.toFixed(2)}.`;
    }
    return base;
  }

  if (/wicket|wickets|fallen|\bout\b/.test(q)) {
    return `${facts.battingTeam} have lost ${facts.score.wickets} wicket${facts.score.wickets === 1 ? "" : "s"} in innings ${facts.currentInnings} (${facts.score.runs}/${facts.score.wickets} in ${facts.score.overs} overs).`;
  }

  if (/over|overs|left|remaining/.test(q)) {
    return `${facts.score.overs} overs bowled in innings ${facts.currentInnings}; ${facts.score.oversRemaining} overs (${facts.score.ballsRemaining} legal balls) remaining.`;
  }

  if (/\b(score|runs?|total)\b/.test(q)) {
    return `${facts.battingTeam} are ${facts.score.runs}/${facts.score.wickets} after ${facts.score.overs} overs in innings ${facts.currentInnings} (RR ${facts.score.runRate.toFixed(2)}).`;
  }

  if (/who.*bat|batting|striker/.test(q)) {
    const last = facts.recentBalls[0];
    return `${facts.battingTeam} are batting against ${facts.bowlingTeam} in innings ${facts.currentInnings}${last?.batter ? ` (latest batter on strike: ${last.batter})` : ""}.`;
  }
  if (/who.*bowl|bowling/.test(q)) {
    const last = facts.recentBalls[0];
    return `${facts.bowlingTeam} are bowling to ${facts.battingTeam} in innings ${facts.currentInnings}${last?.bowler ? ` (latest bowler: ${last.bowler})` : ""}.`;
  }

  return "I can answer questions about the live score, target, required runs, overs remaining, run rate, top scorer, best bowler, boundaries, and recent balls — all strictly from recorded match data.";
}

export const askService = {
  async ask(matchId: string, question: string): Promise<{ answer: string }> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);

    const state = match.state as unknown as MatchState;
    const cycle = match.cycle ?? 1;
    const cur = inn(state, state.currentInnings);
    const batting = state.batTeam[state.currentInnings - 1];
    const bowling = state.bowlTeam[state.currentInnings - 1];

    const [battersRaw, bowlersRaw, bounds, recent] = await Promise.all([
      askRepository.batterStats(matchId, cycle, state.currentInnings),
      askRepository.bowlerStats(matchId, cycle, state.currentInnings),
      askRepository.boundaries(matchId, cycle, state.currentInnings),
      askRepository.recentBalls(matchId, cycle, 6),
    ]);

    const ballsRemaining = Math.max(0, MAX_LEGAL_BALLS - cur.legalBalls);
    const requiredRuns =
      state.currentInnings === 2 && state.target !== null
        ? Math.max(0, state.target - cur.runs)
        : null;
    const requiredRunRate =
      requiredRuns !== null && ballsRemaining > 0
        ? Number((requiredRuns / (ballsRemaining / BALLS_PER_OVER)).toFixed(2))
        : null;

    const firstInn =
      state.currentInnings === 2
        ? {
            team: state.batTeam[0],
            runs: state.innings[0].runs,
            wickets: state.innings[0].wickets,
            overs: oversToBowled(state.innings[0].legalBalls),
            runRate: Number(
              runRate(state.innings[0].runs, state.innings[0].legalBalls).toFixed(2)
            ),
          }
        : null;

    const facts: MatchFacts = {
      matchId,
      teams: { teamA: match.team_a, teamB: match.team_b },
      status: state.status,
      result: state.result,
      currentInnings: state.currentInnings,
      battingTeam: batting,
      bowlingTeam: bowling,
      score: {
        runs: cur.runs,
        wickets: cur.wickets,
        overs: oversToBowled(cur.legalBalls),
        legalBalls: cur.legalBalls,
        ballsRemaining,
        oversRemaining: oversRemaining(cur),
        runRate: Number(runRate(cur.runs, cur.legalBalls).toFixed(2)),
      },
      firstInnings: firstInn,
      target: state.target,
      requiredRuns,
      requiredRunRate,
      boundaries: {
        fours: bounds.fours,
        sixes: bounds.sixes,
        extras: bounds.extras,
        totalBalls: bounds.total_balls,
      },
      batters: battersRaw.map((b) => ({
        batter: b.batter,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
        out: b.out,
      })),
      bowlers: bowlersRaw.map((b) => ({
        bowler: b.bowler,
        overs: oversToBowled(b.legal_balls),
        legalBalls: b.legal_balls,
        runs: b.runs_conceded,
        wickets: b.wickets,
        economy:
          b.legal_balls > 0
            ? Number(runRate(b.runs_conceded, b.legal_balls).toFixed(2))
            : 0,
      })),
      recentBalls: recent.map((b) => ({
        over: b.over_number,
        ball: b.ball_number,
        runs: b.total_runs,
        extraType: b.extra_type,
        isWicket: b.is_wicket,
        batter: b.batter,
        bowler: b.bowler,
      })),
    };

    const fallback = buildDeterministicAnswer(question, facts);
    const answer = await aiService.answerMatchQuestion(question, facts, fallback);
    return { answer };
  },
};
