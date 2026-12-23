"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/matches";
import { getToken } from "@/lib/api";
import type { ChatMessage } from "@krikbuzz/shared";

export function ChatPage() {
  const [matchId] = useState("demo");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { messages: ms } = await api.chatHistory(matchId);
        setMessages(ms.slice(-50));
      } catch {}
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [matchId]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !getToken()) return;
    try {
      const msg = await api.sendChat(matchId, text.trim());
      setMessages((prev) => [...prev.slice(-99), msg as ChatMessage]);
      setText("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed");
    }
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <header className="mb-4">
        <h1 className="text-xl font-bold">Fan Chat</h1>
        <p className="text-sm text-zinc-400">Discuss the match live</p>
      </header>

      <div className="mb-4 h-[calc(100vh-320px)] space-y-3 overflow-y-auto">
        {messages.length === 0 && (
          <p className="text-center text-zinc-500">No messages yet. Start the chat!</p>
        )}
        {messages.map((m) => {
          const isMe = m.userId === getToken() ? (getStoredUser()?.id) : false;
          return (
            <div
              key={m.id}
              className={`flex gap-2 ${isMe ? "flex-row-reverse" : ""}`}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-xs font-bold">
                {m.name.charAt(0).toUpperCase()}
              </div>
              <div
                className={`max-w-[70%] rounded-2xl px-3 py-2 text-sm ${
                  isMe
                    ? "bg-emerald-600 text-white"
                    : "bg-zinc-800 text-zinc-200"
                }`}
              >
                <div className="mb-1 text-xs font-semibold opacity-80">{m.name}</div>
                {m.text}
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={send} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={getToken() ? "Say something…" : "Sign in to chat"}
          disabled={!getToken()}
          maxLength={500}
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!getToken()}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </main>
  );
}

function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("krikbuzz_user");
  return raw ? JSON.parse(raw) : null;
}
