"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Ball, ChatMessage, LeaderboardEntry, Match, WsServerMessage } from "@krikbuzz/shared";
import { api, oversDisplay, runRate, type MatchState } from "@/lib/matches";
import { getToken, WS_URL } from "@/lib/api";

type ConnState = "connecting" | "live" | "reconnecting" | "offline";

export function MatchCentre({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [conn, setConn] = useState<ConnState>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [chatText, setChatText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [bucket, setBucket] = useState("0-5");

  const lastSeq = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);

  const applyBall = useCallback((ball: Ball) => {
    setBalls((prev) => {
      if (ball.seq <= lastSeq.current) return prev;
      lastSeq.current = ball.seq;
      return [...prev.slice(-199), ball];
    });
  }, []);

  // Initial load: match + missed balls + chat + leaderboard.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [m, b, c, l] = await Promise.all([
          api.getMatch(matchId),
          api.getBalls(matchId, 0),
          api.chatHistory(matchId).catch(() => ({ messages: [] })),
          api.leaderboard(matchId).catch(() => ({ leaderboard: [] })),
        ]);
        if (cancelled) return;
        setMatch(m);
        setBalls(b.balls.slice(-100));
        if (b.balls.length) lastSeq.current = b.balls[b.balls.length - 1].seq;
        setMessages(c.messages.slice(-50));
        setLeaderboard(l.leaderboard);
      } catch (e) {
        if (!cancelled) setError("Could not load match");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  // WebSocket with replay: connect with last seq, server sends missed
  // balls then live ones. On close, reconnect with updated lastSeq.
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
          else if (msg.type === "chat")
            setMessages((prev) => [...prev.slice(-99), msg.message]);
        } catch {
          /* ignore malformed */
        }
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

  // Refresh match state + leaderboard periodically (scoreboard truth).
  useEffect(() => {
    const t = setInterval(() => {
      api
        .getMatch(matchId)
        .then(setMatch)
        .catch(() => {});
      api
        .leaderboard(matchId)
        .then((r) => setLeaderboard(r.leaderboard))
        .catch(() => {});
    }, 10_000);
    return () => clearInterval(t);
  }, [matchId]);

  // Auto-scroll feed.
  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
  }, [balls.length]);

  const state = match?.state as unknown as MatchState | undefined;
  const inn = state?.innings[state.currentInnings - 1];

  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatText.trim() || !getToken()) return;
    try {
      const msg = await api.sendChat(matchId, chatText.trim());
      setMessages((prev) => [...prev.slice(-99), msg as ChatMessage]);
      setChatText("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to send");
    }
  }

  async function submitPrediction(e: React.FormEvent) {
    e.preventDefault();
    if (!state || !getToken()) return;
    try {
      await api.predict(matchId, {
        innings: state.currentInnings,
        over: Math.floor((inn?.legalBalls ?? 0) / 6),
        bucket,
      });
      alert("Prediction locked in!");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Prediction failed");
    }
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || !getToken()) return;
    setAnswer(null);
    try {
      const r = await api.ask(matchId, question.trim());
      setAnswer(r.answer);
    } catch (err) {
      setAnswer(err instanceof Error ? err.message : "Ask failed");
    }
  }

  const connLabel = {
    connecting: "Connecting…",
    live: "● Live",
    reconnecting: "Reconnecting…",
    offline: "Sign in for live updates",
  }[conn];

  return (
    <main className="mx-auto max-w-2xl p-4 pb-24">
      <div className="mb-2 flex items-center justify-between">
        <Link href="/" className="text-sm text-emerald-600">
          ← Matches
        </Link>
        <span
          className={`text-xs font-medium ${
            conn === "live" ? "text-red-600" : "text-zinc-500"
          }`}
          aria-live="polite"
        >
          {connLabel}
        </span>
      </div>

      {error && (
        <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Scoreboard */}
      <section
        className="mb-4 rounded-xl bg-zinc-900 p-4 text-white"
        aria-label="Scoreboard"
      >
        {state && inn ? (
          <>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-bold">
                {state.batTeam[state.currentInnings - 1]}{" "}
                <span className="text-3xl">
                  {inn.runs}
                  <span className="text-lg text-zinc-400">/{inn.wickets}</span>
                </span>
              </h2>
              <div className="text-right text-sm text-zinc-300">
                <div>{oversDisplay(inn.legalBalls)} ov</div>
                <div>RR {runRate(inn.runs, inn.legalBalls).toFixed(2)}</div>
              </div>
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              vs {state.bowlTeam[state.currentInnings - 1]} · Innings{" "}
              {state.currentInnings}
              {state.target !== null && state.currentInnings === 2 && (
                <span className="ml-2 text-amber-300">
                  Need {state.target - inn.runs} off{" "}
                  {120 - inn.legalBalls} balls
                </span>
              )}
            </div>
            {state.result && (
              <div className="mt-2 rounded bg-emerald-600 px-3 py-1 text-center text-sm font-semibold">
                {state.result}
              </div>
            )}
          </>
        ) : (
          <p className="text-zinc-400">Loading scoreboard…</p>
        )}
      </section>

      {/* Ball feed */}
      <section className="mb-4">
        <h3 className="mb-2 text-sm font-semibold uppercase text-zinc-500">
          Ball by ball
        </h3>
        <div
          ref={feedRef}
          className="h-64 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 bg-white p-2 text-sm"
          aria-live="polite"
          aria-label="Ball by ball commentary"
        >
          {balls.length === 0 && (
            <p className="p-2 text-zinc-400">Waiting for first ball…</p>
          )}
          {[...balls].reverse().map((b) => (
            <div key={b.seq} className="flex gap-2 border-b border-zinc-100 py-1 last:border-0">
              <span className="w-14 shrink-0 text-zinc-400">
                {b.innings}.{b.overNumber}.{b.ballNumber}
              </span>
              <span className="font-medium">
                {b.isWicket ? "WICKET" : `${b.totalRuns} run${b.totalRuns === 1 ? "" : "s"}`}
                {b.extraType ? ` (${b.extraType})` : ""}
              </span>
              <span className="truncate text-zinc-500">
                {b.batter ?? ""}
                {b.commentary ? ` — ${b.commentary}` : ""}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Predictions */}
      <section className="mb-4 rounded-lg border border-zinc-200 bg-white p-3">
        <h3 className="mb-2 text-sm font-semibold uppercase text-zinc-500">
          Predict next over
        </h3>
        <form onSubmit={submitPrediction} className="flex gap-2">
          <select
            value={bucket}
            onChange={(e) => setBucket(e.target.value)}
            className="rounded border border-zinc-300 px-2 py-1 text-sm"
            aria-label="Runs bucket"
          >
            <option value="0-5">0–5 runs</option>
            <option value="6-10">6–10 runs</option>
            <option value="11+">11+ runs</option>
          </select>
          <button
            type="submit"
            className="rounded bg-emerald-600 px-3 py-1 text-sm font-medium text-white"
          >
            Predict
          </button>
        </form>
        {leaderboard.length > 0 && (
          <ol className="mt-3 space-y-1 text-sm">
            {leaderboard.slice(0, 5).map((e, i) => (
              <li key={e.userId} className="flex justify-between">
                <span>
                  {i + 1}. {e.name}
                </span>
                <span className="font-medium">{e.points} pts</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Ask the match */}
      <section className="mb-4 rounded-lg border border-zinc-200 bg-white p-3">
        <h3 className="mb-2 text-sm font-semibold uppercase text-zinc-500">
          Ask the match
        </h3>
        <form onSubmit={ask} className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. How many runs are needed?"
            className="flex-1 rounded border border-zinc-300 px-2 py-1 text-sm"
            aria-label="Ask a question about the match"
          />
          <button
            type="submit"
            className="rounded bg-zinc-800 px-3 py-1 text-sm font-medium text-white"
          >
            Ask
          </button>
        </form>
        {answer && (
          <p className="mt-2 rounded bg-zinc-50 p-2 text-sm">{answer}</p>
        )}
      </section>

      {/* Chat */}
      <section className="rounded-lg border border-zinc-200 bg-white p-3">
        <h3 className="mb-2 text-sm font-semibold uppercase text-zinc-500">
          Fan chat
        </h3>
        <div className="mb-2 h-40 space-y-1 overflow-y-auto text-sm">
          {messages.length === 0 && (
            <p className="text-zinc-400">No messages yet.</p>
          )}
          {messages.map((m) => (
            <p key={m.id}>
              <span className="font-medium">{m.name}:</span> {m.text}
            </p>
          ))}
        </div>
        <form onSubmit={sendChat} className="flex gap-2">
          <input
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder={getToken() ? "Say something…" : "Sign in to chat"}
            disabled={!getToken()}
            maxLength={500}
            className="flex-1 rounded border border-zinc-300 px-2 py-1 text-sm disabled:bg-zinc-100"
            aria-label="Chat message"
          />
          <button
            type="submit"
            disabled={!getToken()}
            className="rounded bg-emerald-600 px-3 py-1 text-sm font-medium text-white disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </section>
    </main>
  );
}
