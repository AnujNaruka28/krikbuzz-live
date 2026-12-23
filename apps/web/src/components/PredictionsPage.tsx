"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/matches";
import { getToken } from "@/lib/api";
import type { LeaderboardEntry } from "@krikbuzz/shared";

export function PredictionsPage() {
  const [matchId] = useState("demo");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<{ rank: number; points: number; userId: string } | null>(null);
  const [selectedBucket, setSelectedBucket] = useState<"0-5" | "6-10" | "11+">("0-5");
  const [locked, setLocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const userId = getStoredUser()?.id;

  useEffect(() => {
    const load = async () => {
      const { leaderboard } = await api.leaderboard(matchId);
      setLeaderboard(leaderboard);
      const u = userId;
      if (u) {
        const idx = leaderboard.findIndex((e) => e.userId === u);
        if (idx >= 0) setUserRank({ rank: idx + 1, points: leaderboard[idx].points, userId: u });
      }
    };
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [matchId]);

  // Countdown to next over (simulated — real implementation should poll over start)
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 60));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  async function submitPrediction() {
    if (!getToken()) {
      alert("Sign in to predict");
      return;
    }
    try {
      await api.predict(matchId, { innings: 1, over: 0, bucket: selectedBucket });
      setLocked(true);
      alert("Prediction locked in!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed");
    }
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <header className="mb-4">
        <h1 className="text-xl font-bold">Predictions</h1>
        <p className="text-sm text-zinc-400">Predict runs in the next over</p>
      </header>

      {userRank && (
        <div className="mb-4 rounded-lg bg-zinc-800 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Your rank</span>
            <span className="text-lg font-bold text-emerald-400">#{userRank.rank}</span>
          </div>
          <div className="mt-1 text-xs text-zinc-400">{userRank.points} points</div>
        </div>
      )}

      <div className="mb-4 text-center">
        <div className="text-3xl font-mono font-bold text-amber-400">
          {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, "0")}
        </div>
        <p className="text-xs text-zinc-400">until next over locks</p>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        {(["0-5", "6-10", "11+"] as const).map((bucket) => (
          <button
            key={bucket}
            onClick={() => setSelectedBucket(bucket)}
            disabled={locked}
            className={`rounded-lg border-2 p-3 text-center transition ${
              selectedBucket === bucket
                ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                : "border-zinc-700 bg-zinc-800 text-zinc-300"
            } ${locked ? "opacity-50" : ""}`}
          >
            <div className="text-lg font-bold">{bucket}</div>
            <div className="text-xs text-zinc-400">runs</div>
          </button>
        ))}
      </div>

      <button
        onClick={submitPrediction}
        disabled={locked}
        className="w-full rounded-lg bg-emerald-600 py-3 font-semibold text-white disabled:opacity-50"
      >
        {locked ? "Locked" : "Submit Prediction"}
      </button>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">Leaderboard</h2>
        <ul className="space-y-2">
          {leaderboard.slice(0, 5).map((e, i) => (
            <li
              key={e.userId}
              className={`flex items-center justify-between rounded-lg p-2 ${
                e.userId === userRank?.userId ? "bg-zinc-800" : "bg-zinc-900"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">🏆</span>
                <span className="text-sm font-medium">{e.name}</span>
              </div>
              <span className="font-mono text-sm font-bold text-emerald-400">{e.points}</span>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("krikbuzz_user");
  return raw ? JSON.parse(raw) : null;
}
