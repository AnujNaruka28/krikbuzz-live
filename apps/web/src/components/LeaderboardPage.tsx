"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/matches";
import { getToken } from "@/lib/api";
import type { LeaderboardEntry } from "@krikbuzz/shared";

export function LeaderboardPage() {
  const [matchId] = useState("demo");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [tab, setTab] = useState<"overall" | "match" | "over">("match");

  useEffect(() => {
    const load = async () => {
      try {
        const { leaderboard } = await api.leaderboard(matchId);
        setLeaderboard(leaderboard);
      } catch {}
    };
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [matchId]);

  const userId = getToken() ? getStoredUser()?.id : null;
  const userEntry = leaderboard.find((e) => e.userId === userId);

  return (
    <main className="mx-auto max-w-md p-4">
      <header className="mb-4">
        <h1 className="text-xl font-bold">Leaderboard</h1>
        <p className="text-sm text-zinc-400">Top predictors</p>
      </header>

      <div className="mb-4 flex gap-2 border-b border-zinc-800">
        {(["overall", "match", "over"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 border-b-2 pb-2 text-sm font-medium capitalize ${
              tab === t
                ? "border-emerald-500 text-emerald-400"
                : "border-transparent text-zinc-500"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {leaderboard.map((e, i) => (
          <li
            key={e.userId}
            className={`flex items-center gap-3 rounded-lg p-3 ${
              e.userId === userId ? "bg-zinc-800" : "bg-zinc-900"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-sm font-bold">
              {e.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium">
                {e.userId === userId ? "You (" + e.name + ")" : e.name}
              </div>
              <div className="text-xs text-zinc-500">
                {e.correct} correct · {e.near} near
              </div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-emerald-400">{e.points}</div>
              <div className="text-xs text-zinc-500">pts</div>
            </div>
          </li>
        ))}
      </ul>

      {userEntry && (
        <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-center">
          <div className="text-sm font-medium text-emerald-400">
            Your rank: #{leaderboard.indexOf(userEntry) + 1}
          </div>
          <div className="text-xs text-zinc-400">{userEntry.points} points</div>
        </div>
      )}
    </main>
  );
}

function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("krikbuzz_user");
  return raw ? JSON.parse(raw) : null;
}
