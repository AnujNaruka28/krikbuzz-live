"use client";

import { useState } from "react";
import { api } from "@/lib/matches";
import { getToken } from "@/lib/api";

const SUGGESTED = [
  "How many runs are needed to win?",
  "Who is on strike?",
  "What's the run rate?",
  "Will India win?",
  "Who is the top scorer?",
  "Best bowler this innings?",
];

export function AskPage() {
  const [matchId] = useState("demo");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function ask(q: string) {
    if (!getToken()) {
      alert("Sign in to ask");
      return;
    }
    setQuestion(q);
    setAnswer(null);
    setLoading(true);
    try {
      const r = await api.ask(matchId, q);
      setAnswer(r.answer);
    } catch (err) {
      setAnswer(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    await ask(question);
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <header className="mb-4">
        <h1 className="text-xl font-bold">Ask the Match</h1>
        <p className="text-sm text-zinc-400">Ask anything about the live match</p>
      </header>

      <div className="mb-4 space-y-2">
        {SUGGESTED.map((q) => (
          <button
            key={q}
            onClick={() => ask(q)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-left text-sm text-zinc-300 hover:border-emerald-500 hover:bg-zinc-700"
          >
            {q}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mb-4">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Or type your own question…"
          className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Asking…" : "Ask"}
        </button>
      </form>

      {answer && (
        <div className="rounded-lg border border-zinc-700 bg-zinc-800 p-3">
          <div className="mb-1 text-xs font-semibold uppercase text-zinc-500">AI Answer</div>
          <p className="text-sm text-zinc-200">{answer}</p>
        </div>
      )}
    </main>
  );
}
