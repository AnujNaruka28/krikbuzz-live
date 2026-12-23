import { chatRepository } from "./chat.repository.js";
import { matchRepository } from "../matches/match.repository.js";
import { rateLimit } from "../../shared/utils/rateLimit.js";
import {
  notFound,
  tooManyRequests,
  unprocessable,
} from "../../shared/errors/AppError.js";
import { eventPublisher } from "../realtime/event.publisher.js";
import type { ChatMessage } from "./chat.dto.js";
import type { ChatRow } from "./chat.repository.js";

const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10_000;

// Placeholder moderation — swap for the LLM moderator in Phase 8.
// Returns true if the message should be blocked.
const BLOCKED_PATTERNS = [
  /\b(kill yourself|kys|go die|chutiya|madarchod|bhenchod|randi|harami)\b/i,
  /(https?:\/\/|www\.)/i, // no links in fan chat
];

function moderate(text: string): boolean {
  return BLOCKED_PATTERNS.some((re) => re.test(text));
}

function toChatMessage(row: ChatRow): ChatMessage {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name ?? "fan",
    text: row.text,
    createdAt: row.created_at.toISOString(),
  };
}

export const chatService = {
  async send(
    userId: string,
    userName: string,
    matchId: string,
    text: string
  ): Promise<ChatMessage> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);

    if (!rateLimit(`chat:${userId}:${matchId}`, RATE_LIMIT, RATE_WINDOW_MS)) {
      throw tooManyRequests("Slow down — max 5 messages per 10 seconds");
    }

    const status = moderate(text) ? "blocked" : "approved";
    const row = await chatRepository.insert(userId, matchId, text, status);

    if (status === "blocked") {
      throw unprocessable("Message blocked by moderation");
    }

    const message = toChatMessage({ ...row, name: userName });
    eventPublisher.publishChat(matchId, message);
    return message;
  },

  async history(matchId: string): Promise<ChatMessage[]> {
    const match = await matchRepository.getMatch(matchId);
    if (!match) throw notFound(`Match ${matchId} not found`);
    const rows = await chatRepository.listRecent(matchId);
    return rows.map(toChatMessage);
  },
};
