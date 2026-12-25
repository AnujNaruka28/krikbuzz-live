import type { WebSocket } from "ws";
import type { Ball, ChatMessage, InningsSummary, WsServerMessage } from "@krikbuzz/shared";

export interface RoomClient {
  ws: WebSocket;
  userId: string;
  name: string;
  matchId: string;
  /** While true, incoming live events are buffered, not sent. */
  replaying: boolean;
  /** Buffered live events collected during replay. */
  buffer: WsServerMessage[];
}

const rooms = new Map<string, Set<RoomClient>>();

function roomKey(matchId: string) {
  return `match:${matchId}`;
}

function deliver(client: RoomClient, msg: WsServerMessage) {
  if (client.replaying) {
    client.buffer.push(msg);
    return;
  }
  if (client.ws.readyState === client.ws.OPEN) {
    client.ws.send(JSON.stringify(msg));
  }
}

export const eventPublisher = {
  join(matchId: string, client: RoomClient) {
    const key = roomKey(matchId);
    let room = rooms.get(key);
    if (!room) {
      room = new Set();
      rooms.set(key, room);
    }
    room.add(client);
  },

  leave(matchId: string, client: RoomClient) {
    const room = rooms.get(roomKey(matchId));
    if (!room) return;
    room.delete(client);
    if (room.size === 0) rooms.delete(roomKey(matchId));
  },

  publishBall(matchId: string, ball: Ball) {
    const msg: WsServerMessage = { type: "ball", seq: ball.seq, ball };
    const room = rooms.get(roomKey(matchId));
    if (!room) return;
    for (const client of room) deliver(client, msg);
  },

  publishCommentary(matchId: string, seq: number, commentary: string) {
    const msg: WsServerMessage = { type: "commentary", seq, commentary };
    const room = rooms.get(roomKey(matchId));
    if (!room) return;
    for (const client of room) deliver(client, msg);
  },

  publishSummary(matchId: string, summary: InningsSummary) {
    const msg: WsServerMessage = { type: "summary", summary };
    const room = rooms.get(roomKey(matchId));
    if (!room) return;
    for (const client of room) deliver(client, msg);
  },

  publishChat(matchId: string, message: ChatMessage) {
    const msg: WsServerMessage = { type: "chat", message };
    const room = rooms.get(roomKey(matchId));
    if (!room) return;
    for (const client of room) deliver(client, msg);
  },

  roomSize(matchId: string): number {
    return rooms.get(roomKey(matchId))?.size ?? 0;
  },
};
