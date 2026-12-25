"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Radio, ArrowRight, AlertCircle, RefreshCw } from "lucide-react";
import type { Match } from "@krikbuzz/shared";
import { api, oversDisplay, runRate, type MatchState } from "@/lib/matches";
import { ApiError, loadOfflineSnapshot, saveOfflineSnapshot } from "@/lib/api";

function teamMonogram(name: string): string {
  return name.slice(0, 3).toUpperCase();
}

export function MatchesClient() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  async function load() {
    setError(null);
    try {
      const r = await api.listMatches();
      setMatches(r.matches);
      setIsOffline(false);
      saveOfflineSnapshot("matches", r.matches);
    } catch (e) {
      const cached = loadOfflineSnapshot<Match[]>("matches");
      if (cached) {
        setMatches(cached.data);
        setIsOffline(true);
      } else {
        setError(
          e instanceof ApiError
            ? e.message
            : "Could not reach the match server. Check your connection and try again."
        );
      }
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-200"
      >
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
            aria-hidden="true"
          />
          <div className="flex-1">
            <p className="text-sm font-semibold">Unable to load matches</p>
            <p className="mt-1 text-xs text-red-300/90">{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-200 transition-colors hover:bg-red-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!matches) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading matches">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="animate-pulse rounded-2xl border border-slate-800 bg-slate-900 p-5"
          >
            <div className="h-4 w-40 rounded bg-slate-800" />
            <div className="mt-5 flex items-center justify-between">
              <div className="h-8 w-24 rounded bg-slate-800" />
              <div className="h-8 w-24 rounded bg-slate-800" />
            </div>
            <div className="mt-5 h-10 w-full rounded-xl bg-slate-800" />
          </div>
        ))}
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <Radio className="mx-auto h-8 w-8 text-slate-600" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-slate-300">
          No matches scheduled right now
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Check back shortly for live ball-by-ball coverage.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {isOffline && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-300">
          Offline mode — showing last cached match snapshot.
        </div>
      )}

      <ul className="space-y-4">
        {matches.map((m) => {
          const state = m.state as unknown as MatchState | undefined;
          const inn1 = state?.innings?.[0];
          const inn2 = state?.innings?.[1];
          const curIdx = state ? state.currentInnings - 1 : 0;
          const curInn = state?.innings?.[curIdx];
          const team1Name = state?.batTeam?.[0] ?? m.teamA;
          const team2Name = state?.batTeam?.[1] ?? m.teamB;
          const requiredRuns =
            state?.currentInnings === 2 && state.target !== null && inn2
              ? Math.max(0, state.target - inn2.runs)
              : null;
          const remainingBalls = inn2
            ? Math.max(0, 120 - inn2.legalBalls)
            : null;

          return (
            <li key={m.id}>
              <article className="rounded-2xl border border-slate-800 bg-slate-900 p-5 transition-colors hover:border-slate-700">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-100">
                      {m.teamA} vs {m.teamB}
                    </h2>
                    <p className="text-xs text-slate-400">
                      T20 Live Match · Innings {state?.currentInnings ?? 1}
                      {m.cycle && m.cycle > 1 ? ` · Match #${m.cycle}` : ""}
                    </p>
                  </div>
                  {m.status === "live" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                        aria-hidden="true"
                      />
                      LIVE
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-medium uppercase text-slate-300">
                      {m.status}
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-[11px] font-bold text-slate-200">
                        {teamMonogram(team1Name)}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-100">
                          {team1Name}
                        </p>
                        {state?.currentInnings === 1 && (
                          <p className="text-[11px] text-emerald-400">Batting</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-base font-bold text-slate-100">
                        {inn1 ? `${inn1.runs}/${inn1.wickets}` : "0/0"}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {inn1 ? `${oversDisplay(inn1.legalBalls)} ov` : "0.0 ov"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-[11px] font-bold text-slate-200">
                        {teamMonogram(team2Name)}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-100">
                          {team2Name}
                        </p>
                        {state?.currentInnings === 2 && (
                          <p className="text-[11px] text-emerald-400">Chasing</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-base font-bold text-slate-100">
                        {inn2 ? `${inn2.runs}/${inn2.wickets}` : "—"}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {inn2
                          ? `${oversDisplay(inn2.legalBalls)} ov`
                          : "Yet to bat"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-400 tabular-nums">
                  <span>
                    {state?.result
                      ? state.result
                      : requiredRuns !== null && remainingBalls !== null
                        ? `${team2Name} need ${requiredRuns} from ${remainingBalls} ball${remainingBalls === 1 ? "" : "s"}`
                        : curInn
                          ? `CRR ${runRate(curInn.runs, curInn.legalBalls).toFixed(2)}`
                          : "Starting soon"}
                  </span>
                  {state?.target !== null && state?.currentInnings === 2 && (
                    <span className="font-semibold text-amber-400">
                      Target {state.target}
                    </span>
                  )}
                </div>

                <Link
                  href={`/match/${m.id}`}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                >
                  Open live match centre
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
