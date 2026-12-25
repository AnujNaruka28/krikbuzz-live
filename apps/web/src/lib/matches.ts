import type {
  Ball,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  Match,
  Prediction,
} from "@krikbuzz/shared";
import { apiFetch, type SessionUser } from "./api";

export interface MatchStateInnings {
  runs: number;
  wickets: number;
  legalBalls: number;
}

export interface MatchState {
  status: "live" | "innings_break" | "completed";
  currentInnings: 1 | 2;
  innings: MatchStateInnings[];
  target: number | null;
  batTeam: [string, string];
  bowlTeam: [string, string];
  result: string | null;
  lastBowler?: string | null;
}

export interface ScorecardInnings {
  innings: 1 | 2;
  team: string;
  bowlTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  fours: number;
  sixes: number;
  extras: number;
  batters: Array<{
    batter: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    out: boolean;
  }>;
  bowlers: Array<{
    bowler: string;
    overs: string;
    runs: number;
    wickets: number;
    economy: number;
  }>;
}

export interface ScorecardResponse {
  matchId: string;
  cycle: number;
  currentInnings: 1 | 2;
  innings: ScorecardInnings[];
}

export interface MyPredictionsResponse {
  innings: 1 | 2;
  openOver: number | null;
  predictions: Prediction[];
}

export function oversDisplay(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function runRate(runs: number, legalBalls: number): number {
  return legalBalls === 0 ? 0 : runs / (legalBalls / 6);
}

export function getOpenOver(state?: MatchState): number | null {
  if (!state || state.status !== "live") return null;
  const inn = state.innings[state.currentInnings - 1];
  if (!inn) return null;
  const startedOvers = Math.floor(inn.legalBalls / 6);
  const inProgress = inn.legalBalls % 6 > 0;
  const open = inProgress ? startedOvers + 1 : startedOvers;
  return open < 20 ? open : null;
}

export function formatBallBadge(ball: Ball): string {
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return ball.extraRuns > 1 ? `${ball.extraRuns}Wd` : "Wd";
  if (ball.extraType === "noball") return ball.batRuns > 0 ? `${ball.batRuns}Nb` : "Nb";
  if (ball.extraType === "bye") return `${ball.totalRuns}B`;
  if (ball.extraType === "legbye") return `${ball.totalRuns}Lb`;
  return String(ball.totalRuns);
}

export const api = {
  listMatches: () => apiFetch<{ matches: Match[] }>("/api/matches"),
  getMatch: (id: string) => apiFetch<Match>(`/api/matches/${id}`),
  getBalls: (id: string, since = 0) =>
    apiFetch<{ balls: Ball[] }>(`/api/matches/${id}/balls?since=${since}`),
  getScorecard: (id: string) =>
    apiFetch<ScorecardResponse>(`/api/matches/${id}/scorecard`),
  getSummaries: (id: string) =>
    apiFetch<{ summaries: InningsSummary[] }>(`/api/matches/${id}/summaries`),
  signup: (body: { email: string; password: string; name: string }) =>
    apiFetch<{ token: string; user: SessionUser }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ token: string; user: SessionUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  myPredictions: (matchId: string) =>
    apiFetch<MyPredictionsResponse>(`/api/matches/${matchId}/predictions/me`),
  predict: (
    matchId: string,
    body: { innings: number; over: number; bucket: string }
  ) =>
    apiFetch<Prediction>(`/api/matches/${matchId}/predictions`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  leaderboard: (matchId: string) =>
    apiFetch<{ leaderboard: LeaderboardEntry[] }>(
      `/api/matches/${matchId}/leaderboard`
    ),
  chatHistory: (matchId: string) =>
    apiFetch<{ messages: ChatMessage[] }>(`/api/matches/${matchId}/chat`),
  sendChat: (matchId: string, text: string) =>
    apiFetch<ChatMessage>(`/api/matches/${matchId}/chat`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  ask: (matchId: string, question: string) =>
    apiFetch<{ answer: string }>(`/api/matches/${matchId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
};
