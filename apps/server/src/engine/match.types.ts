export type ExtraType = "wide" | "noball" | "bye" | "legbye" | null;

export interface DeliveryOutcome {
  batRuns: number; // 0,1,2,3,4,6 typically
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  batter?: string;
  bowler?: string;
}

export interface ProcessedBall {
  innings: number;
  overNumber: number;
  ballNumber: number;
  batRuns: number;
  extraType: ExtraType;
  extraRuns: number;
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  batter: string | null;
  bowler: string | null;
  scoreAfter: number;
  wicketsAfter: number;
  oversAfter: string; // e.g. "5.2"
}

export interface InningsState {
  runs: number;
  wickets: number;
  legalBalls: number; // 0..120
}

export type MatchStatus = "live" | "innings_break" | "completed";

export interface MatchState {
  status: MatchStatus;
  currentInnings: 1 | 2;
  innings: [InningsState, InningsState?];
  target: number | null; // set for innings 2
  batTeam: [string, string];
  bowlTeam: [string, string];
  result: string | null;
  lastBowler: string | null;
}

export const MAX_OVERS = 20;
export const MAX_WICKETS = 10;
export const BALLS_PER_OVER = 6;
export const MAX_LEGAL_BALLS = MAX_OVERS * BALLS_PER_OVER;

export function oversToBowled(legalBalls: number): string {
  const overs = Math.floor(legalBalls / BALLS_PER_OVER);
  const balls = legalBalls % BALLS_PER_OVER;
  return `${overs}.${balls}`;
}

export function runRate(runs: number, legalBalls: number): number {
  if (legalBalls === 0) return 0;
  return runs / (legalBalls / BALLS_PER_OVER);
}

export function isLegalDelivery(outcome: DeliveryOutcome): boolean {
  return outcome.extraType !== "wide" && outcome.extraType !== "noball";
}

export function initialMatchState(
  teamA: string,
  teamB: string
): MatchState {
  return {
    status: "live",
    currentInnings: 1,
    innings: [{ runs: 0, wickets: 0, legalBalls: 0 }],
    target: null,
    batTeam: [teamA, teamB],
    bowlTeam: [teamB, teamA],
    result: null,
    lastBowler: null,
  };
}
