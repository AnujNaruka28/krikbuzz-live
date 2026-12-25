import { WebSocketServer, type WebSocket } from "ws";
import type { Server } from "node:http";
import { verifyToken } from "../../shared/middleware/auth.js";
import { matchRepository } from "../matches/match.repository.js";
import { eventPublisher, type RoomClient } from "./event.publisher.js";
import { replayMissedBalls } from "./socket.handlers.js";
import type { WsServerMessage } from "@krikbuzz/shared";

interface AliveWebSocket extends WebSocket {
  isAlive?: boolean;
}

export function attachWebSocketServer(httpServer: Server): WebSocketServer {
  const wss = new WebSocketServer({
    server: httpServer,
    path: "/ws",
    perMessageDeflate: false,
  });

  const heartbeat = setInterval(() => {
    for (const raw of wss.clients) {
      const ws = raw as AliveWebSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30_000);
  heartbeat.unref();

  wss.on("close", () => clearInterval(heartbeat));

  wss.on("connection", (rawWs, req) => {
    const ws = rawWs as AliveWebSocket;
    ws.isAlive = true;
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    const url = new URL(req.url ?? "/", "http://localhost");
    const matchId = url.searchParams.get("matchId");
    const since = Number(url.searchParams.get("since") ?? "0");
    const token = url.searchParams.get("token");

    const fail = (message: string) => {
      if (ws.readyState === ws.OPEN) {
        const msg: WsServerMessage = { type: "error", message };
        ws.send(JSON.stringify(msg));
        ws.close(1008, message);
      }
    };

    if (!matchId) return fail("matchId is required");
    if (!Number.isInteger(since) || since < 0) {
      return fail("since must be a non-negative integer");
    }

    // Token is optional per contract (/ws?matchId=<id>&since=<seq>):
    // verify when supplied, otherwise allow anonymous spectator access.
    let user = { id: "anon", name: "spectator" };
    if (token) {
      try {
        const verified = verifyToken(token);
        user = { id: verified.id, name: verified.name };
      } catch {
        return fail("Invalid or expired token");
      }
    }

    matchRepository
      .getMatch(matchId)
      .then(async (match) => {
        if (!match) return fail(`Match ${matchId} not found`);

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
        ws.on("close", () => eventPublisher.leave(matchId, client));
        ws.on("error", () => eventPublisher.leave(matchId, client));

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
          const sa = a.type === "ball" ? a.seq : Number.MAX_SAFE_INTEGER;
          const sb = b.type === "ball" ? b.seq : Number.MAX_SAFE_INTEGER;
          return sa - sb;
        });
        client.buffer = [];

        for (const msg of pending) {
          if (msg.type === "ball" && msg.seq <= lastSeq) continue;
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify(msg));
          }
          if (msg.type === "ball") lastSeq = msg.seq;
        }
      })
      .catch(() => fail("Match lookup failed"));
  });

  return wss;
}
