"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/matches";
import { setSession, ApiError } from "@/lib/api";

export function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === "login"
          ? await api.login({ email, password })
          : await api.signup({ email, password, name });
      setSession(res.token, res.user);
      router.push("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {mode === "signup" && (
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Display name"
          required
          className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
          aria-label="Display name"
        />
      )}
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        required
        className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
        aria-label="Email"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password (min 8 chars)"
        required
        minLength={mode === "signup" ? 8 : 1}
        className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
        aria-label="Password"
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded bg-emerald-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? "…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
      <button
        type="button"
        onClick={() => setMode(mode === "login" ? "signup" : "login")}
        className="w-full text-center text-sm text-emerald-600"
      >
        {mode === "login"
          ? "No account? Sign up"
          : "Have an account? Sign in"}
      </button>
    </form>
  );
}
