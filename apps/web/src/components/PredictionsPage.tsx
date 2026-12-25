"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Target, Lock, CheckCircle2, Trophy, AlertCircle } from "lucide-react";
import type { LeaderboardEntry, Match, Prediction, WsServerMessage } from "@krikbuzz/shared";
import { api, getOpenOver, oversDisplay, type MatchState } from "@/lib/matches";
import { ApiError, getStoredUser, getToken, WS_URL, type SessionUser } from "@/lib/api";

export function PredictionsPage() {
  const [matchId] = useState("demo");
  const [match, setMatch] = useState<Match | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myPreds, setMyPreds] = useState<Prediction[]>([]);
  const [selectedBucket, setSelectedBucket] = useState<"0-5" | "6-10" | "11+">("6-10");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [m, lb] = await Promise.all([
        api.getMatch(matchId),
        api.leaderboard(matchId),
      ]);
      setMatch(m);
      setLeaderboard(lb.leaderboard);
      if (getToken()) {
        const mine = await api.myPredictions(matchId);
        setMyPreds(mine.predictions);
      }
    } catch {
      // keep previous state on transient error
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    setUser(getToken() ? getStoredUser<SessionUser>() : null);
    void loadAll();
  }, [loadAll]);

  // Refresh in real time whenever a ball lands over WebSocket
  useEffect(() => {
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;
    let ws: WebSocket | null = null;

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=0`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsServerMessage;
          if (msg.type === "ball") void loadAll();
        } catch {}
      };
      ws.onclose = () => {
        if (!closed) retry = setTimeout(connect, 2500);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    };
  }, [matchId, loadAll]);

  const state = match?.state as unknown as MatchState | undefined;
  const openOver = getOpenOver(state);
  const curInn = state ? state.innings[state.currentInnings - 1] : undefined;
  const ballsLeftInCurrentOver = curInn ? 6 - (curInn.legalBalls % 6) : 6;
  const existingForOpen =
    openOver !== null && state
      ? myPreds.find(
          (p) => p.innings === state.currentInnings && p.over === openOver
        )
      : undefined;

  async function submitPrediction() {
    if (!getToken()) {
      setFeedback({ type: "err", text: "Please sign in to lock in a prediction." });
      return;
    }
    if (!state || openOver === null) {
      setFeedback({ type: "err", text: "No upcoming over is open right now." });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await api.predict(matchId, {
        innings: state.currentInnings,
        over: openOver,
        bucket: selectedBucket,
      });
      setMyPreds((prev) => [created, ...prev]);
      setFeedback({
        type: "ok",
        text: `Locked "${selectedBucket}" runs for Innings ${state.currentInnings}, Over ${openOver + 1}.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ApiError ? err.message : "Could not submit prediction.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const userRankIdx = user
    ? leaderboard.findIndex((e) => e.userId === user.id)
    : -1;

  if (loading) {
    return (
      <main className="space-y-4 p-4" aria-busy="true">
        <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
        <div className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
      </main>
    );
  }

  return (
    <main className="space-y-4 p-4">
      {userRankIdx >= 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
          <div>
            <p className="text-xs font-medium text-emerald-300">Your rank</p>
            <p className="text-lg font-bold text-white tabular-nums">
              #{userRankIdx + 1} · {leaderboard[userRankIdx].points} pts
            </p>
          </div>
          <Trophy className="h-5 w-5 text-emerald-400" aria-hidden="true" />
        </div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Target className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Next Over Prediction
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              10 pts for exact bucket · 3 pts for adjacent bucket
            </p>
          </div>
          {curInn && state && (
            <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-300 tabular-nums">
              I{state.currentInnings} · {oversDisplay(curInn.legalBalls)} ov
            </span>
          )}
        </div>

        {openOver !== null && state ? (
          <>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-amber-300">
                Open: Innings {state.currentInnings}, Over {openOver + 1}
              </span>
              <span className="font-mono text-amber-200 tabular-nums">
                {curInn && curInn.legalBalls % 6 === 0
                  ? "Starts on next ball"
                  : `${ballsLeftInCurrentOver} ball${ballsLeftInCurrentOver === 1 ? "" : "s"} until start`}
              </span>
            </div>

            {existingForOpen ? (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                <Lock className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>
                  Locked in <strong>{existingForOpen.bucket}</strong> runs for Over{" "}
                  {openOver + 1}.
                </span>
              </div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {(["0-5", "6-10", "11+"] as const).map((bucket) => (
                    <button
                      key={bucket}
                      type="button"
                      onClick={() => setSelectedBucket(bucket)}
                      aria-pressed={selectedBucket === bucket}
                      className={`rounded-xl border-2 p-3 text-center transition-colors ${
                        selectedBucket === bucket
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                          : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="text-lg font-bold tabular-nums">{bucket}</div>
                      <div className="text-[11px] text-slate-400">runs</div>
                    </button>
                  ))}
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={submitPrediction}
                    disabled={submitting}
                    className="mt-4 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {submitting
                      ? "Locking in…"
                      : `Lock ${selectedBucket} for Over ${openOver + 1}`}
                  </button>
                ) : (
                  <Link
                    href="/auth"
                    className="mt-4 block w-full rounded-xl bg-emerald-500 py-2.5 text-center text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                  >
                    Sign in to submit prediction
                  </Link>
                )}
              </>
            )}
          </>
        ) : (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
            No upcoming overs open in this innings right now.
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              feedback.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {myPreds.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your predictions this match
          </h2>
          <ul className="space-y-2">
            {myPreds.slice(0, 6).map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3.5 py-2 text-xs tabular-nums"
              >
                <span className="text-slate-300">
                  Innings {p.innings} · Over {p.over + 1} ·{" "}
                  <strong className="text-slate-100">{p.bucket}</strong>
                </span>
                {p.scored ? (
                  <span
                    className={`font-semibold ${
                      p.points === 10
                        ? "text-emerald-400"
                        : p.points === 3
                          ? "text-amber-400"
                          : "text-slate-500"
                    }`}
                  >
                    +{p.points} pts
                  </span>
                ) : (
                  <span className="text-slate-500">Pending</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Top predictors
          </h2>
          <Link href="/leaderboard" className="text-xs font-medium text-emerald-400 hover:underline">
            Full board
          </Link>
        </div>
        {leaderboard.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            No scored predictions yet. Be the first!
          </p>
        ) : (
          <ul className="space-y-2">
            {leaderboard.slice(0, 5).map((e, i) => (
              <li
                key={e.userId}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm ${
                  e.userId === user?.id ? "bg-slate-800" : "bg-slate-950/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 font-mono text-xs font-bold text-slate-400 tabular-nums">
                    #{i + 1}
                  </span>
                  <span className="font-medium text-slate-100">{e.name}</span>
                </div>
                <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                  {e.points} pts
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
