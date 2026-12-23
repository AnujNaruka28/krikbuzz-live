import { WebSocketServer } from "ws";
import type { Server } from "node:http";
import { verifyToken } from "../../shared/middleware/auth.js";
import { matchRepository } from "../matches/match.repository.js";
import { eventPublisher, type RoomClient } from "./event.publisher.js";
import { replayMissedBalls } from "./socket.handlers.js";
import type { WsServerMessage } from "@krikbuzz/shared";

export function attachWebSocketServer(httpServer: Server): WebSocketServer {
  const wss = new WebSocketServer({
    server: httpServer,
    path: "/ws",
  });

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const matchId = url.searchParams.get("matchId");
    const since = Number(url.searchParams.get("since") ?? "0");
    const token = url.searchParams.get("token");

    const fail = (message: string) => {
      const msg: WsServerMessage = { type: "error", message };
      ws.send(JSON.stringify(msg));
      ws.close(1008, message);
    };

    if (!matchId) return fail("matchId is required");
    if (!token) return fail("token is required");

    let user;
    try {
      user = verifyToken(token);
    } catch {
      return fail("Invalid or expired token");
    }

    matchRepository
      .getMatch(matchId)
      .then(async (match) => {
        if (!match) return fail(`Match ${matchId} not found`);
        if (!Number.isInteger(since) || since < 0) {
          return fail("since must be a non-negative integer");
        }

        const client: RoomClient = {
          ws,
          userId: user.id,
          name: user.name,
          matchId,
          replaying: true,
          buffer: [],
        };

        // Join the room BEFORE replaying so live events are buffered,
        // never lost, while history is being sent.
        eventPublisher.join(matchId, client);

        let lastSeq = since;
        try {
          lastSeq = await replayMissedBalls(client, since);
        } catch {
          eventPublisher.leave(matchId, client);
          return fail("Replay failed");
        }

        // Drain buffered live events, deduping against what we replayed.
        client.replaying = false;
        const pending = client.buffer.sort((a, b) => {
          const sa = a.type === "ball" ? a.seq : 0;
          const sb = b.type === "ball" ? b.seq : 0;
          return sa - sb;
        });
        client.buffer = [];

        for (const msg of pending) {
          if (msg.type === "ball" && msg.seq <= lastSeq) continue;
          ws.send(JSON.stringify(msg));
          if (msg.type === "ball") lastSeq = msg.seq;
        }

        ws.on("close", () => eventPublisher.leave(matchId, client));
        ws.on("error", () => eventPublisher.leave(matchId, client));
      })
      .catch(() => fail("Match lookup failed"));
  });

  return wss;
}
