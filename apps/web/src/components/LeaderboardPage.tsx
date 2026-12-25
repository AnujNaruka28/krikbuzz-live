"use client";

import { useState, useEffect } from "react";
import { Trophy, AlertCircle } from "lucide-react";
import { api } from "@/lib/matches";
import { getStoredUser, getToken, type SessionUser } from "@/lib/api";
import type { LeaderboardEntry } from "@krikbuzz/shared";

export function LeaderboardPage() {
  const [matchId] = useState("demo");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    setUser(getToken() ? getStoredUser<SessionUser>() : null);
    const load = async () => {
      try {
        const res = await api.leaderboard(matchId);
        setLeaderboard(res.leaderboard);
        setError(null);
      } catch {
        setError("Could not load leaderboard.");
      } finally {
        setLoading(false);
      }
    };
    void load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [matchId]);

  const userRank = user
    ? leaderboard.findIndex((e) => e.userId === user.id)
    : -1;

  return (
    <main className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-base font-bold text-slate-100">
          <Trophy className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Match Leaderboard
        </h1>
        <span className="text-xs text-slate-400">Exact 10 pts · Near 3 pts</span>
      </div>

      {userRank >= 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
          <div>
            <p className="text-xs font-medium text-emerald-300">Your standing</p>
            <p className="text-lg font-bold text-white tabular-nums">
              Rank #{userRank + 1} · {leaderboard[userRank].points} pts
            </p>
          </div>
          <div className="text-right text-xs text-slate-300 tabular-nums">
            {leaderboard[userRank].correct} exact · {leaderboard[userRank].near} near
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-xl border border-slate-800 bg-slate-900"
            />
          ))}
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
          <Trophy className="mx-auto h-8 w-8 text-slate-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-300">
            No scored predictions yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Predict an upcoming over and points will appear once the over finishes.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {leaderboard.map((e, i) => {
            const isMe = Boolean(user && e.userId === user.id);
            return (
              <li
                key={e.userId}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 ${
                  isMe
                    ? "border-emerald-500/30 bg-slate-800"
                    : "border-slate-800/80 bg-slate-900"
                }`}
              >
                <span className="w-6 font-mono text-xs font-bold text-slate-400 tabular-nums">
                  #{i + 1}
                </span>
                <div
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-xs font-bold text-slate-200"
                >
                  {e.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-100">
                    {isMe ? `${e.name} (You)` : e.name}
                  </div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    {e.correct} exact · {e.near} near
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-mono text-base font-bold text-emerald-400">
                    {e.points}
                  </div>
                  <div className="text-[10px] uppercase text-slate-500">pts</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
