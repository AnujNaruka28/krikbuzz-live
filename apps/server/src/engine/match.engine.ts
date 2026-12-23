import {
  BALLS_PER_OVER,
  MAX_LEGAL_BALLS,
  MAX_WICKETS,
  isLegalDelivery,
  oversToBowled,
  type DeliveryOutcome,
  type MatchState,
  type ProcessedBall,
} from "./match.types.js";

export interface EngineResult {
  ball: ProcessedBall;
  state: MatchState;
}

function currentInnings(state: MatchState) {
  return state.innings[state.currentInnings - 1]!;
}

function inningsComplete(state: MatchState): boolean {
  const inn = currentInnings(state);
  if (state.currentInnings === 1) {
    return inn.legalBalls >= MAX_LEGAL_BALLS || inn.wickets >= MAX_WICKETS;
  }
  // Second innings ends on overs/wickets, or as soon as target is reached.
  return (
    inn.legalBalls >= MAX_LEGAL_BALLS ||
    inn.wickets >= MAX_WICKETS ||
    (state.target !== null && inn.runs >= state.target)
  );
}

function buildResult(state: MatchState): string {
  const [i1, i2] = state.innings;
  if (!i2) return "";
  const first = i1.runs;
  const second = i2.runs;
  if (state.target !== null && second >= state.target) {
    const ballsLeft = MAX_LEGAL_BALLS - i2.legalBalls;
    const wkts = MAX_WICKETS - i2.wickets;
    return `${state.batTeam[1]} won by ${wkts} wicket${wkts === 1 ? "" : "s"} (${ballsLeft} ball${ballsLeft === 1 ? "" : "s"} left)`;
  }
  if (first === second) return "Match tied";
  const winner = first > second ? state.batTeam[0] : state.batTeam[1];
  return `${winner} won by ${Math.abs(first - second)} run${Math.abs(first - second) === 1 ? "" : "s"}`;
}

export function processDelivery(
  prev: MatchState,
  outcome: DeliveryOutcome,
  seq: number
): EngineResult {
  // Deep-ish copy so the caller's state is untouched.
  const state: MatchState = {
    ...prev,
    innings: prev.innings.map((i) => ({ ...i })) as MatchState["innings"],
  };

  const inn = currentInnings(state);
  const legal = isLegalDelivery(outcome);
  const totalRuns = outcome.batRuns + outcome.extraRuns;

  if (legal) {
    inn.legalBalls += 1;
    inn.runs += totalRuns;
    if (outcome.isWicket) inn.wickets += 1;
  } else {
    // Wide / no-ball: runs count, but no legal ball and no wicket credit
    // for the batter (wicket on a no-ball still counts in real cricket, but
    // we keep the MVP model simple: extras never add a wicket).
    inn.runs += totalRuns;
  }

  // Position within the over: legal balls report the slot just bowled;
  // extras report the slot of the next legal ball (they don't consume one).
  const slot = legal ? inn.legalBalls - 1 : inn.legalBalls;
  const overNumber = Math.floor(slot / BALLS_PER_OVER);
  const ballNumber = (slot % BALLS_PER_OVER) + 1;

  const ball: ProcessedBall = {
    innings: state.currentInnings,
    overNumber,
    ballNumber,
    batRuns: outcome.batRuns,
    extraType: outcome.extraType,
    extraRuns: outcome.extraRuns,
    totalRuns,
    isLegal: legal,
    isWicket: outcome.isWicket && legal,
    batter: outcome.batter ?? null,
    bowler: outcome.bowler ?? state.lastBowler,
    scoreAfter: inn.runs,
    wicketsAfter: inn.wickets,
    oversAfter: oversToBowled(inn.legalBalls),
  };
  if (outcome.bowler) state.lastBowler = outcome.bowler;

  if (inningsComplete(state)) {
    if (state.currentInnings === 1) {
      state.innings[1] = { runs: 0, wickets: 0, legalBalls: 0 };
      state.currentInnings = 2;
      state.target = state.innings[0].runs + 1;
      state.status = "live"; // straight into innings 2
    } else {
      state.status = "completed";
      state.result = buildResult(state);
    }
  }

  return { ball, state };
}
