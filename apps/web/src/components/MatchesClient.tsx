"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Match } from "@krikbuzz/shared";
import { api } from "@/lib/matches";
import { ApiError } from "@/lib/api";

export function MatchesClient() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listMatches()
      .then((r) => setMatches(r.matches))
      .catch((e) =>
        setError(e instanceof ApiError ? e.message : "Failed to load matches")
      );
  }, []);

  if (error) {
    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">
        {error} — is the API running on {process.env.NEXT_PUBLIC_API_URL}?
      </div>
    );
  }
  if (!matches) {
    return <p className="text-zinc-500">Loading matches…</p>;
  }
  if (matches.length === 0) {
    return <p className="text-zinc-500">No matches right now.</p>;
  }

  return (
    <ul className="space-y-3">
      {matches.map((m) => (
        <li key={m.id}>
          <Link
            href={`/match/${m.id}`}
            className="block rounded-lg border border-zinc-200 p-4 hover:border-emerald-500"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                {m.teamA} vs {m.teamB}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${
                  m.status === "live"
                    ? "bg-red-100 text-red-700"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {m.status}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
