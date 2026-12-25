"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Send, AlertTriangle, MessageSquare } from "lucide-react";
import type { ChatMessage, WsServerMessage } from "@krikbuzz/shared";
import { api } from "@/lib/matches";
import { ApiError, getStoredUser, getToken, WS_URL, type SessionUser } from "@/lib/api";

export function ChatPage() {
  const [matchId] = useState("demo");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUser(getToken() ? getStoredUser<SessionUser>() : null);
    api
      .chatHistory(matchId)
      .then((r) => setMessages(r.messages.slice(-50)))
      .catch(() => setError("Could not load chat history."))
      .finally(() => setLoading(false));
  }, [matchId]);

  useEffect(() => {
    let closed = false;
    let retry: ReturnType<typeof setTimeout>;
    let ws: WebSocket | null = null;

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=999999999`);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as WsServerMessage;
          if (msg.type === "chat") {
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.message.id)) return prev;
              return [...prev.slice(-99), msg.message];
            });
          }
        } catch {}
      };
      ws.onclose = () => {
        if (!closed) retry = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    };
  }, [matchId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !getToken()) return;
    setSending(true);
    setError(null);
    try {
      const msg = await api.sendChat(matchId, trimmed);
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev.slice(-99), msg];
      });
      setText("");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(
          err.status === 422
            ? err.message
            : err.status === 429
              ? "Rate limit reached (max 5 messages per 10 seconds)."
              : err.message
        );
      } else {
        setError("Could not send message.");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex h-[calc(100dvh-148px)] flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-base font-bold text-slate-100">
          <MessageSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          Fan Chat
        </h1>
        <span className="text-xs text-slate-400">5 msgs / 10s · Moderated</span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-4">
        {loading && (
          <p className="text-center text-xs text-slate-400">Loading chat…</p>
        )}
        {!loading && messages.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">
            No messages yet. Start the conversation!
          </p>
        )}
        {messages.map((m) => {
          const isMe = Boolean(user && m.userId === user.id);
          return (
            <div
              key={m.id}
              className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : ""}`}
            >
              <div
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-[11px] font-bold text-slate-200"
              >
                {m.name.charAt(0).toUpperCase()}
              </div>
              <div
                className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                  isMe
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-800 text-slate-100"
                }`}
              >
                <div
                  className={`mb-0.5 text-[11px] font-semibold ${
                    isMe ? "text-slate-900/75" : "text-slate-400"
                  }`}
                >
                  {isMe ? "You" : m.name}
                </div>
                <p className="break-words leading-snug">{m.text}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {user ? (
        <form onSubmit={send} className="flex gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Chat message
          </label>
          <input
            id="chat-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cheer for your team…"
            maxLength={500}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send message"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      ) : (
        <Link
          href="/auth"
          className="block rounded-xl bg-emerald-500 py-2.5 text-center text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
        >
          Sign in to join fan chat
        </Link>
      )}
    </main>
  );
}
