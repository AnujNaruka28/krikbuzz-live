"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Sparkles,
  Wifi,
  WifiOff,
  AlertCircle,
  Trophy,
} from "lucide-react";
import type {
  Ball,
  InningsSummary,
  Match,
  WsServerMessage,
} from "@krikbuzz/shared";
import {
  api,
  formatBallBadge,
  oversDisplay,
  runRate,
  type MatchState,
  type ScorecardResponse,
} from "@/lib/matches";
import {
  getToken,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
  WS_URL,
} from "@/lib/api";

type ConnState = "connecting" | "live" | "reconnecting" | "offline";
type Tab = "live" | "scorecard" | "commentary" | "stats";

function badgeClass(ball: Ball): string {
  if (ball.isWicket) return "bg-red-500 text-white";
  if (ball.batRuns === 6) return "bg-amber-400 text-slate-950";
  if (ball.batRuns === 4) return "bg-emerald-500 text-slate-950";
  if (ball.extraType === "wide" || ball.extraType === "noball") {
    return "bg-sky-500/20 text-sky-300 border border-sky-500/40";
  }
  if (ball.totalRuns === 0) return "bg-slate-800 text-slate-400";
  return "bg-slate-700 text-slate-100";
}

function describeBall(b: Ball): string {
  const batter = b.batter ?? "the batter";
  const bowler = b.bowler ?? "the bowler";
  if (b.isWicket) return `WICKET! ${bowler} removes ${batter}.`;
  if (b.extraType === "wide") {
    return `Wide ball from ${bowler}, ${b.extraRuns} extra run${b.extraRuns === 1 ? "" : "s"}.`;
  }
  if (b.extraType === "noball") {
    return `No-ball by ${bowler} — ${b.totalRuns} total run${b.totalRuns === 1 ? "" : "s"}.`;
  }
  if (b.batRuns === 6) return `SIX! ${batter} launches ${bowler} over the rope.`;
  if (b.batRuns === 4) return `FOUR! ${batter} finds the boundary off ${bowler}.`;
  if (b.totalRuns === 0) return `Dot ball from ${bowler} to ${batter}.`;
  return `${b.totalRuns} run${b.totalRuns === 1 ? "" : "s"} — ${batter} off ${bowler}.`;
}

export function MatchCentre({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [scorecard, setScorecard] = useState<ScorecardResponse | null>(null);
  const [summaries, setSummaries] = useState<InningsSummary[]>([]);
  const [tab, setTab] = useState<Tab>("live");
  const [conn, setConn] = useState<ConnState>("connecting");
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertsEnabled, setAlertsEnabled] = useState(false);

  const lastSeq = useRef(0);
  const alertsRef = useRef(false);
  const canNotify =
    typeof window !== "undefined" && "Notification" in window;

  useEffect(() => {
    alertsRef.current = alertsEnabled;
  }, [alertsEnabled]);

  const applyBall = useCallback(
    (ball: Ball, isLivePush: boolean) => {
      let isNew = false;
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev;
        isNew = true;
        if (ball.seq > lastSeq.current) lastSeq.current = ball.seq;
        const next = [...prev, ball].sort((a, b) => a.seq - b.seq);
        const trimmed = next.slice(-240);
        saveOfflineSnapshot(`balls_${matchId}`, trimmed);
        return trimmed;
      });

      if (
        isLivePush &&
        isNew &&
        ball.isWicket &&
        alertsRef.current &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification("WICKET! Krikbuzz Live", {
          body: `${ball.batter ?? "Batter"} dismissed by ${ball.bowler ?? "bowler"} (${ball.overNumber}.${ball.ballNumber})`,
          icon: "/icon.svg",
        });
      }
    },
    [matchId]
  );

  const refreshMeta = useCallback(async () => {
    try {
      const [m, sc, sum] = await Promise.all([
        api.getMatch(matchId),
        api.getScorecard(matchId),
        api.getSummaries(matchId),
      ]);
      setMatch(m);
      setScorecard(sc);
      setSummaries(sum.summaries);
      setOfflineMode(false);
      saveOfflineSnapshot(`match_${matchId}`, m);
      saveOfflineSnapshot(`scorecard_${matchId}`, sc);
    } catch {
      // Keep current/cached view on transient poll error
    }
  }, [matchId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [m, b, sc, sum] = await Promise.all([
          api.getMatch(matchId),
          api.getBalls(matchId, 0),
          api.getScorecard(matchId),
          api.getSummaries(matchId),
        ]);
        if (cancelled) return;
        setMatch(m);
        setBalls(b.balls.slice(-240));
        setScorecard(sc);
        setSummaries(sum.summaries);
        if (b.balls.length) {
          lastSeq.current = b.balls[b.balls.length - 1].seq;
        }
        saveOfflineSnapshot(`match_${matchId}`, m);
        saveOfflineSnapshot(`balls_${matchId}`, b.balls.slice(-240));
        saveOfflineSnapshot(`scorecard_${matchId}`, sc);
      } catch {
        if (cancelled) return;
        const cachedMatch = loadOfflineSnapshot<Match>(`match_${matchId}`);
        const cachedBalls = loadOfflineSnapshot<Ball[]>(`balls_${matchId}`);
        const cachedSc = loadOfflineSnapshot<ScorecardResponse>(
          `scorecard_${matchId}`
        );
        if (cachedMatch) {
          setMatch(cachedMatch.data);
          setBalls(cachedBalls?.data ?? []);
          setScorecard(cachedSc?.data ?? null);
          setOfflineMode(true);
        } else {
          setError("Could not load this match. Please check the server and retry.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  // Connect WebSocket immediately — token is optional per contract so spectators get live balls.
  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false;
    let retryTimer: ReturnType<typeof setTimeout>;
    let attempt = 0;

    const connect = () => {
      if (closed) return;
      setConn(attempt === 0 ? "connecting" : "reconnecting");
      const token = getToken();
      const params = new URLSearchParams({
        matchId,
        since: String(lastSeq.current),
      });
      if (token) params.set("token", token);

      ws = new WebSocket(`${WS_URL}/ws?${params.toString()}`);
      ws.onopen = () => {
        attempt = 0;
        setConn("live");
        setOfflineMode(false);
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsServerMessage;
          if (msg.type === "ball") {
            applyBall(msg.ball, true);
            void refreshMeta();
          } else if (msg.type === "commentary") {
            setBalls((prev) =>
              prev.map((b) =>
                b.seq === msg.seq ? { ...b, commentary: msg.commentary } : b
              )
            );
          } else if (msg.type === "summary") {
            setSummaries((prev) => {
              const filtered = prev.filter(
                (s) =>
                  !(
                    s.cycle === msg.summary.cycle &&
                    s.innings === msg.summary.innings
                  )
              );
              return [...filtered, msg.summary].sort(
                (a, b) => a.innings - b.innings
              );
            });
          }
        } catch {
          // Ignore malformed frame
        }
      };
      ws.onclose = () => {
        if (closed) return;
        attempt += 1;
        setConn("reconnecting");
        const delay = Math.min(1000 * Math.pow(1.5, attempt - 1), 8000);
        retryTimer = setTimeout(connect, delay);
      };
      ws.onerror = () => ws?.close();
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(retryTimer);
      ws?.close();
    };
  }, [matchId, applyBall, refreshMeta]);

  async function toggleWicketAlerts() {
    if (!canNotify) return;
    if (alertsEnabled) {
      setAlertsEnabled(false);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setAlertsEnabled(true);
    }
  }

  const state = match?.state as unknown as MatchState | undefined;
  const inn = state?.innings[state.currentInnings - 1];
  const prevInn = state?.currentInnings === 2 ? state.innings[0] : null;

  const currentOverBalls = useMemo(() => {
    if (!balls.length || !state) return [];
    const last = balls[balls.length - 1];
    return balls.filter(
      (b) => b.innings === last.innings && b.overNumber === last.overNumber
    );
  }, [balls, state]);

  const TABS: Array<{ id: Tab; label: string }> = [
    { id: "live", label: "Live Feed" },
    { id: "scorecard", label: "Scorecard" },
    { id: "commentary", label: "Commentary" },
    { id: "stats", label: "Stats" },
  ];

  if (loading) {
    return (
      <main className="space-y-4 p-4" aria-busy="true">
        <div className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
        <div className="h-10 animate-pulse rounded-xl bg-slate-900" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-900" />
          ))}
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="p-4">
        <div
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-red-200"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">Match unavailable</p>
              <p className="mt-1 text-xs text-red-300">{error}</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              conn === "live"
                ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                : conn === "reconnecting" || conn === "connecting"
                  ? "border border-amber-500/30 bg-amber-500/15 text-amber-300"
                  : "border border-slate-700 bg-slate-800 text-slate-400"
            }`}
          >
            {conn === "live" ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {conn === "live"
              ? "Live"
              : conn === "reconnecting"
                ? "Reconnecting…"
                : conn === "connecting"
                  ? "Connecting…"
                  : "Offline"}
          </span>
          {offlineMode && (
            <span className="text-xs text-amber-300">Cached scorecard</span>
          )}
        </div>

        {canNotify && (
          <button
            type="button"
            onClick={toggleWicketAlerts}
            aria-pressed={alertsEnabled}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              alertsEnabled
                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {alertsEnabled ? (
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {alertsEnabled ? "Wicket alerts on" : "Wicket alerts"}
          </button>
        )}
      </div>

      {state && inn && (
        <section
          aria-label="Live scoreboard"
          className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-400">
                {state.batTeam[state.currentInnings - 1]} vs{" "}
                {state.bowlTeam[state.currentInnings - 1]} · Innings{" "}
                {state.currentInnings}
              </p>
              <div
                aria-live="polite"
                className="mt-1 flex items-baseline gap-1.5 tabular-nums"
              >
                <span className="text-4xl font-bold tracking-tight text-white">
                  {inn.runs}/{inn.wickets}
                </span>
                <span className="font-mono text-base text-slate-400">
                  ({oversDisplay(inn.legalBalls)})
                </span>
              </div>
              {prevInn && (
                <p className="mt-1 text-xs text-slate-400 tabular-nums">
                  {state.batTeam[0]}: {prevInn.runs}/{prevInn.wickets} (
                  {oversDisplay(prevInn.legalBalls)})
                </p>
              )}
            </div>

            <div className="text-right tabular-nums">
              <div className="text-xs text-slate-400">CRR</div>
              <div className="font-mono text-xl font-bold text-slate-100">
                {runRate(inn.runs, inn.legalBalls).toFixed(2)}
              </div>
              {state.target !== null && state.currentInnings === 2 && (
                <div className="mt-1 text-xs font-semibold text-amber-400">
                  Target {state.target}
                </div>
              )}
            </div>
          </div>

          {state.target !== null &&
            state.currentInnings === 2 &&
            !state.result && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2 text-xs tabular-nums">
                <span className="font-medium text-amber-200">
                  Need {Math.max(0, state.target - inn.runs)} runs in{" "}
                  {Math.max(0, 120 - inn.legalBalls)} balls
                </span>
                <span className="font-mono font-semibold text-amber-300">
                  RRR{" "}
                  {(
                    Math.max(0, state.target - inn.runs) /
                    (Math.max(1, 120 - inn.legalBalls) / 6)
                  ).toFixed(2)}
                </span>
              </div>
            )}

          {state.result && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2.5 text-sm font-semibold text-emerald-300">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              {state.result}
            </div>
          )}

          {currentOverBalls.length > 0 && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-2 overflow-x-auto">
                <span className="shrink-0 text-xs font-medium text-slate-400">
                  This over
                </span>
                <div className="flex items-center gap-1.5">
                  {currentOverBalls.map((b) => (
                    <span
                      key={b.seq}
                      title={`${b.overNumber}.${b.ballNumber}: ${b.batter ?? ""} vs ${b.bowler ?? ""}`}
                      className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${badgeClass(b)}`}
                    >
                      {formatBallBadge(b)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <div
        role="tablist"
        aria-label="Match views"
        className="flex gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors sm:text-sm ${
              tab === t.id
                ? "bg-slate-800 text-emerald-400"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "live" && <LiveTab balls={balls} />}
        {tab === "scorecard" && <ScorecardTab scorecard={scorecard} />}
        {tab === "commentary" && (
          <CommentaryTab balls={balls} summaries={summaries} />
        )}
        {tab === "stats" && <StatsTab balls={balls} state={state} />}
      </div>
    </main>
  );
}

function LiveTab({ balls }: { balls: Ball[] }) {
  if (balls.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
        Waiting for the first delivery…
      </div>
    );
  }

  return (
    <ul className="space-y-2" aria-label="Ball-by-ball feed">
      {[...balls].reverse().slice(0, 60).map((b) => (
        <li
          key={b.seq}
          className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-900 p-3.5"
        >
          <div className="w-10 shrink-0 pt-0.5 font-mono text-xs text-slate-400 tabular-nums">
            {b.overNumber}.{b.ballNumber}
          </div>
          <span
            className={`flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${badgeClass(b)}`}
          >
            {formatBallBadge(b)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-100">
              {b.bowler ?? "Bowler"} to {b.batter ?? "Batter"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
              {b.commentary ?? describeBall(b)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ScorecardTab({ scorecard }: { scorecard: ScorecardResponse | null }) {
  const [selectedInnings, setSelectedInnings] = useState<number>(
    scorecard?.currentInnings ?? 1
  );

  useEffect(() => {
    if (scorecard?.currentInnings) {
      setSelectedInnings(scorecard.currentInnings);
    }
  }, [scorecard?.currentInnings]);

  if (!scorecard || scorecard.innings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
        Scorecard will appear once the first ball is bowled.
      </div>
    );
  }

  const active =
    scorecard.innings.find((i) => i.innings === selectedInnings) ??
    scorecard.innings[0];

  return (
    <div className="space-y-4">
      {scorecard.innings.length > 1 && (
        <div className="flex gap-2">
          {scorecard.innings.map((i) => (
            <button
              key={i.innings}
              type="button"
              onClick={() => setSelectedInnings(i.innings)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active.innings === i.innings
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {i.team} ({i.runs}/{i.wickets})
            </button>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-100">
            {active.team} Batting
          </h3>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {active.runs}/{active.wickets} ({active.overs})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-slate-950/60 text-slate-400">
              <tr>
                <th className="px-4 py-2 font-medium">Batter</th>
                <th className="px-2 py-2 text-right font-medium">R</th>
                <th className="px-2 py-2 text-right font-medium">B</th>
                <th className="px-2 py-2 text-right font-medium">4s</th>
                <th className="px-2 py-2 text-right font-medium">6s</th>
                <th className="px-4 py-2 text-right font-medium">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {active.batters.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-4 text-center text-slate-500"
                  >
                    No batting stats yet
                  </td>
                </tr>
              ) : (
                active.batters.map((b) => (
                  <tr key={b.batter} className="text-slate-200">
                    <td className="px-4 py-2.5 font-medium">
                      {b.batter}
                      {!b.out && (
                        <span className="ml-1 text-emerald-400">*</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-right font-bold text-white">
                      {b.runs}
                    </td>
                    <td className="px-2 py-2.5 text-right text-slate-400">
                      {b.balls}
                    </td>
                    <td className="px-2 py-2.5 text-right text-slate-400">
                      {b.fours}
                    </td>
                    <td className="px-2 py-2.5 text-right text-slate-400">
                      {b.sixes}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-300">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/40 px-4 py-2.5 text-xs text-slate-400 tabular-nums">
          <span>Extras: {active.extras}</span>
          <span>
            Fours: {active.fours} · Sixes: {active.sixes}
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="border-b border-slate-800 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-100">
            {active.bowlTeam} Bowling
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead className="bg-slate-950/60 text-slate-400">
              <tr>
                <th className="px-4 py-2 font-medium">Bowler</th>
                <th className="px-2 py-2 text-right font-medium">O</th>
                <th className="px-2 py-2 text-right font-medium">R</th>
                <th className="px-2 py-2 text-right font-medium">W</th>
                <th className="px-4 py-2 text-right font-medium">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {active.bowlers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-4 text-center text-slate-500"
                  >
                    No bowling stats yet
                  </td>
                </tr>
              ) : (
                active.bowlers.map((b) => (
                  <tr key={b.bowler} className="text-slate-200">
                    <td className="px-4 py-2.5 font-medium">{b.bowler}</td>
                    <td className="px-2 py-2.5 text-right text-slate-400">
                      {b.overs}
                    </td>
                    <td className="px-2 py-2.5 text-right text-slate-400">
                      {b.runs}
                    </td>
                    <td className="px-2 py-2.5 text-right font-bold text-white">
                      {b.wickets}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-300">
                      {b.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CommentaryTab({
  balls,
  summaries,
}: {
  balls: Ball[];
  summaries: InningsSummary[];
}) {
  return (
    <div className="space-y-4">
      {summaries.map((sum) => (
        <section
          key={sum.id}
          className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            AI Innings {sum.innings} Highlights
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-100">
            {sum.highlights.map((h, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="font-mono text-emerald-400">{idx + 1}.</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {balls.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
          Commentary will stream here as each ball is bowled.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {[...balls].reverse().slice(0, 40).map((b) => (
            <li
              key={b.seq}
              className="rounded-xl border border-slate-800/80 bg-slate-900 p-3.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-mono tabular-nums">
                  Innings {b.innings} · Over {b.overNumber}.{b.ballNumber}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeClass(b)}`}
                >
                  {formatBallBadge(b)}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                {b.commentary ?? describeBall(b)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatsTab({ balls, state }: { balls: Ball[]; state?: MatchState }) {
  const fours = balls.filter((b) => b.batRuns === 4).length;
  const sixes = balls.filter((b) => b.batRuns === 6).length;
  const wickets = balls.filter((b) => b.isWicket).length;
  const extras = balls.reduce((sum, b) => sum + b.extraRuns, 0);

  const oversBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { label: string; runs: number; wickets: number }
    >();
    for (const b of balls) {
      const key = `${b.innings}-${b.overNumber}`;
      const existing = map.get(key) ?? {
        label: `I${b.innings}.${b.overNumber + 1}`,
        runs: 0,
        wickets: 0,
      };
      existing.runs += b.totalRuns;
      if (b.isWicket) existing.wickets += 1;
      map.set(key, existing);
    }
    return [...map.values()].slice(-10);
  }, [balls]);

  const maxOverRuns = Math.max(10, ...oversBreakdown.map((o) => o.runs));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center tabular-nums">
          <div className="text-2xl font-bold text-emerald-400">{fours}</div>
          <div className="mt-0.5 text-xs text-slate-400">Fours</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center tabular-nums">
          <div className="text-2xl font-bold text-amber-400">{sixes}</div>
          <div className="mt-0.5 text-xs text-slate-400">Sixes</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center tabular-nums">
          <div className="text-2xl font-bold text-red-400">{wickets}</div>
          <div className="mt-0.5 text-xs text-slate-400">Wickets</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 text-center tabular-nums">
          <div className="text-2xl font-bold text-slate-100">{extras}</div>
          <div className="mt-0.5 text-xs text-slate-400">Extra runs</div>
        </div>
      </div>

      {oversBreakdown.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <h3 className="text-sm font-semibold text-slate-100">
            Runs per over (recent)
          </h3>
          <div className="mt-4 flex h-32 items-end gap-2">
            {oversBreakdown.map((o) => {
              const pct = Math.max(8, Math.round((o.runs / maxOverRuns) * 100));
              return (
                <div
                  key={o.label}
                  className="flex flex-1 flex-col items-center gap-1"
                >
                  <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                    {o.runs}
                  </span>
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      o.wickets > 0 ? "bg-amber-400" : "bg-emerald-500"
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${o.label}: ${o.runs} runs, ${o.wickets} wicket(s)`}
                  />
                  <span className="font-mono text-[10px] text-slate-500">
                    {o.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {state && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">
          <span>
            Match status:{" "}
            <strong className="capitalize text-slate-200">{state.status}</strong>
          </span>
          <span className="tabular-nums">
            Recorded balls:{" "}
            <strong className="text-slate-200">{balls.length}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
