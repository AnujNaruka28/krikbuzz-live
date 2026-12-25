"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HelpCircle, Mic, MicOff, Send, AlertCircle } from "lucide-react";
import { api } from "@/lib/matches";
import { ApiError, getToken } from "@/lib/api";

const SUGGESTED = [
  "What is the current score?",
  "Who is the top scorer?",
  "Who is the best bowler?",
  "How many runs are needed to win?",
  "What's the run rate?",
  "How many sixes so far?",
];

interface QAItem {
  id: number;
  question: string;
  answer: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function AskPage() {
  const [matchId] = useState("demo");
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<QAItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);

  useEffect(() => {
    setSignedIn(Boolean(getToken()));
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  async function ask(q: string) {
    const trimmed = q.trim();
    if (!trimmed) return;
    if (!getToken()) {
      setError("Please sign in to ask questions about the match.");
      return;
    }
    setQuestion(trimmed);
    setError(null);
    setLoading(true);
    try {
      const r = await api.ask(matchId, trimmed);
      setHistory((prev) => [
        { id: Date.now(), question: trimmed, answer: r.answer },
        ...prev.slice(0, 9),
      ]);
      setQuestion("");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not get an answer right now."
      );
    } finally {
      setLoading(false);
    }
  }

  function startVoice() {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuestion(transcript);
        void ask(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await ask(question);
  }

  return (
    <main className="space-y-4 p-4">
      <div>
        <h1 className="flex items-center gap-2 text-base font-bold text-slate-100">
          <HelpCircle className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Ask the Match
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Grounded answers strictly from recorded match balls & scoreboard data.
        </p>
      </div>

      {!signedIn && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-300">Sign in to ask live match questions.</p>
          <Link
            href="/auth"
            className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Sign in
          </Link>
        </div>
      )}

      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="ask-input" className="sr-only">
          Ask a match question
        </label>
        <input
          id="ask-input"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, top scorer, run rate…"
          maxLength={1000}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        {voiceSupported && (
          <button
            type="button"
            onClick={startVoice}
            disabled={listening || loading}
            aria-label={listening ? "Listening…" : "Voice ask"}
            className={`rounded-xl border px-3 py-2.5 transition-colors ${
              listening
                ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => ask(q)}
            disabled={loading}
            className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-white disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
      )}

      {history.length > 0 && (
        <ul className="space-y-3">
          {history.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-4"
            >
              <p className="text-xs font-medium text-slate-400">{item.question}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                {item.answer}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
