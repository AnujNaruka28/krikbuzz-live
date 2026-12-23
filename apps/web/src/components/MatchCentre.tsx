"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Ball, ChatMessage, LeaderboardEntry, Match, WsServerMessage } from "@krikbuzz/shared";
import { api, oversDisplay, runRate, type MatchState } from "@/lib/matches";
import { getToken, WS_URL } from "@/lib/api";

type ConnState = "connecting" | "live" | "reconnecting" | "offline";
type Tab = "live" | "scorecard" | "commentary" | "stats";

export function MatchCentre({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [tab, setTab] = useState<Tab>("live");
  const [conn, setConn] = useState<ConnState>("connecting");
  const [error, setError] = useState<string | null>(null);

  const lastSeq = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);

  const applyBall = useCallback((ball: Ball) => {
    setBalls((prev) => {
      if (ball.seq <= lastSeq.current) return prev;
      lastSeq.current = ball.seq;
      return [...prev.slice(-199), ball];
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [m, b] = await Promise.all([
          api.getMatch(matchId),
          api.getBalls(matchId, 0),
        ]);
        if (cancelled) return;
        setMatch(m);
        setBalls(b.balls.slice(-100));
        if (b.balls.length) lastSeq.current = b.balls[b.balls.length - 1].seq;
      } catch (e) {
        if (!cancelled) setError("Could not load match");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setConn("offline");
      return;
    }
    let ws: WebSocket | null = null;
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      setConn((c) => (c === "live" ? "reconnecting" : "connecting"));
      ws = new WebSocket(
        `${WS_URL}/ws?matchId=${matchId}&since=${lastSeq.current}&token=${encodeURIComponent(token)}`
      );
      ws.onopen = () => setConn("live");
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsServerMessage;
          if (msg.type === "ball") applyBall(msg.ball);
        } catch {}
      };
      ws.onclose = () => {
        if (closed) return;
        setConn("reconnecting");
        retry = setTimeout(connect, 1500);
      };
      ws.onerror = () => ws?.close();
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    };
  }, [matchId, applyBall]);

  useEffect(() => {
    const t = setInterval(() => {
      api.getMatch(matchId).then(setMatch).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [matchId]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
  }, [balls.length]);

  const state = match?.state as unknown as MatchState | undefined;
  const inn = state?.innings[state.currentInnings - 1];

  const scoreboard = state && inn ? (
    <div className="rounded-xl bg-zinc-900 p-4 text-white">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="text-3xl font-bold">
            {inn.runs}
            <span className="text-lg text-zinc-400">/{inn.wickets}</span>
          </div>
          <div className="text-sm text-zinc-400">
            {state.batTeam[state.currentInnings - 1]} vs{" "}
            {state.bowlTeam[state.currentInnings - 1]}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-mono">{oversDisplay(inn.legalBalls)}</div>
          <div className="text-xs text-zinc-400">RR {runRate(inn.runs, inn.legalBalls).toFixed(2)}</div>
        </div>
      </div>
      {state.target !== null && state.currentInnings === 2 && (
        <div className="mt-3 flex items-center justify-between rounded-lg bg-zinc-800 px-3 py-2">
          <span className="text-sm text-zinc-400">Need {state.target - inn.runs} runs</span>
          <span className="text-sm font-medium text-amber-400">
            {((state.target - inn.runs) / ((120 - inn.legalBalls) / 6 || 1)).toFixed(2)} RRR
          </span>
        </div>
      )}
      {state.result && (
        <div className="mt-3 rounded-lg bg-emerald-600 px-3 py-2 text-center text-sm font-semibold">
          {state.result}
        </div>
      )}
    </div>
  ) : null;

  const TABS: Tab[] = ["live", "scorecard", "commentary", "stats"];

  return (
    <main className="mx-auto max-w-md p-4 pb-20">
      <div className="mb-3 flex items-center justify-between">
        <Link href="/" className="text-sm text-emerald-400">
          ← Back
        </Link>
        <span
          className={`text-xs font-medium ${
            conn === "live" ? "text-red-400" : "text-zinc-500"
          }`}
        >
          {conn === "live" ? "● Live" : conn}
        </span>
      </div>

      {error && (
        <div className="mb-4 rounded border border-red-900 bg-red-900/20 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {scoreboard}

      <div className="mt-4 flex gap-2 border-b border-zinc-800">
        {TABS.map((t) => (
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

      <div className="mt-4">
        {tab === "live" && <LiveTab balls={balls} />}
        {tab === "scorecard" && <ScorecardTab balls={balls} state={state} />}
        {tab === "commentary" && <CommentaryTab balls={balls} />}
        {tab === "stats" && <StatsTab balls={balls} state={state} />}
      </div>
    </main>
  );
}

function LiveTab({ balls }: { balls: Ball[] }) {
  const feedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
  }, [balls.length]);

  return (
    <div ref={feedRef} className="h-[400px] space-y-2 overflow-y-auto">
      {balls.length === 0 && <p className="text-center text-zinc-500">Waiting for first ball…</p>}
      {[...balls].reverse().map((b) => (
        <div key={b.seq} className="flex items-center gap-3 rounded-lg bg-zinc-900 p-3">
          <div className="text-sm font-mono text-zinc-500">
            {b.innings}.{b.overNumber}.{b.ballNumber}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-sm font-bold ${
                  b.isWicket
                    ? "bg-red-500 text-white"
                    : b.totalRuns >= 6
                    ? "bg-amber-500 text-black"
                    : "bg-zinc-700 text-zinc-200"
                }`}
              >
                {b.isWicket ? "W" : b.totalRuns}
              </span>
              <span className="text-sm text-zinc-400">{b.batter ?? ""}</span>
            </div>
            {b.commentary && <p className="mt-1 text-xs text-zinc-500">{b.commentary}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

function ScorecardTab({ balls, state }: { balls: Ball[]; state?: MatchState }) {
  return (
    <div className="rounded-lg bg-zinc-900 p-4 text-sm">
      <h3 className="mb-2 font-semibold">Ball-by-ball</h3>
      <div className="space-y-1 font-mono text-xs">
        {balls.slice(-30).map((b) => (
          <div key={b.seq} className="flex gap-2 text-zinc-400">
            <span>{b.innings}.{b.overNumber}.{b.ballNumber}</span>
            <span className={b.isWicket ? "text-red-400" : ""}>{b.isWicket ? "W" : b.totalRuns}</span>
            <span className="text-zinc-600">{b.bowler ?? ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CommentaryTab({ balls }: { balls: Ball[] }) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-3">
        <div className="mb-2 text-xs font-semibold uppercase text-zinc-500">AI Commentary</div>
        <p className="text-sm text-zinc-300">
          {balls.length > 0
            ? `Exciting finish! ${balls.at(-1)?.batter} is holding the innings together with ${balls.filter((b) => b.batRuns >= 4).length} boundaries.`
            : "No balls yet."}
        </p>
      </div>
      <div className="h-[300px] space-y-2 overflow-y-auto">
        {[...balls].reverse().slice(0, 20).map((b) => (
          <div key={b.seq} className="text-sm text-zinc-400">
            <span className="font-mono text-zinc-600">
              {b.innings}.{b.overNumber}.{b.ballNumber}
            </span>{" "}
            {b.isWicket ? "WICKET!" : `${b.totalRuns} run${b.totalRuns === 1 ? "" : "s"}`}
            {b.batter && ` off ${b.bowler}`}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatsTab({ balls, state }: { balls: Ball[]; state?: MatchState }) {
  const fours = balls.filter((b) => b.batRuns === 4).length;
  const sixes = balls.filter((b) => b.batRuns === 6).length;
  const extras = balls.filter((b) => b.extraRuns > 0).length;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-zinc-900 p-3 text-center">
          <div className="text-2xl font-bold text-emerald-400">{fours}</div>
          <div className="text-xs text-zinc-500">Fours</div>
        </div>
        <div className="rounded-lg bg-zinc-900 p-3 text-center">
          <div className="text-2xl font-bold text-amber-400">{sixes}</div>
          <div className="text-xs text-zinc-500">Sixes</div>
        </div>
        <div className="rounded-lg bg-zinc-900 p-3 text-center">
          <div className="text-2xl font-bold text-zinc-300">{extras}</div>
          <div className="text-xs text-zinc-500">Extras</div>
        </div>
        <div className="rounded-lg bg-zinc-900 p-3 text-center">
          <div className="text-2xl font-bold text-zinc-300">{balls.length}</div>
          <div className="text-xs text-zinc-500">Total Balls</div>
        </div>
      </div>
      {state && (
        <div className="rounded-lg bg-zinc-900 p-3">
          <h3 className="mb-2 text-sm font-semibold">Match Status</h3>
          <div className="space-y-1 text-sm text-zinc-400">
            <div>Status: {state.status}</div>
            <div>Innings: {state.currentInnings}</div>
            {state.target !== null && <div>Target: {state.target}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
