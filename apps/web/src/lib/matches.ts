import type { Match, Ball, ChatMessage, LeaderboardEntry } from "@krikbuzz/shared";
import { apiFetch } from "./api";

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
}

export function oversDisplay(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function runRate(runs: number, legalBalls: number): number {
  return legalBalls === 0 ? 0 : runs / (legalBalls / 6);
}

export const api = {
  listMatches: () => apiFetch<{ matches: Match[] }>("/api/matches"),
  getMatch: (id: string) => apiFetch<Match>(`/api/matches/${id}`),
  getBalls: (id: string, since = 0) =>
    apiFetch<{ balls: Ball[] }>(`/api/matches/${id}/balls?since=${since}`),
  signup: (body: { email: string; password: string; name: string }) =>
    apiFetch<{ token: string; user: unknown }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<{ token: string; user: unknown }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  predict: (
    matchId: string,
    body: { innings: number; over: number; bucket: string }
  ) =>
    apiFetch(`/api/matches/${matchId}/predictions`, {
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
    apiFetch(`/api/matches/${matchId}/chat`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  ask: (matchId: string, question: string) =>
    apiFetch<{ answer: string }>(`/api/matches/${matchId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
};
