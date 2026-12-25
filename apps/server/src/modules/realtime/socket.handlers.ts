import type { WebSocket } from "ws";
import type { Ball } from "@krikbuzz/shared";
import { matchRepository } from "../matches/match.repository.js";
import { notFound } from "../../shared/errors/AppError.js";
import type { RoomClient } from "./event.publisher.js";

function toSharedBall(row: {
  id: string;
  match_id: string;
  seq: string;
  innings: number;
  over_number: number;
  ball_number: number;
  bat_runs: number;
  extra_type: string | null;
  extra_runs: number;
  total_runs: number;
  is_legal: boolean;
  is_wicket: boolean;
  batter: string | null;
  bowler: string | null;
  commentary?: string | null;
  created_at: Date;
}): Ball {
  return {
    id: row.id,
    matchId: row.match_id,
    seq: Number(row.seq),
    innings: row.innings,
    overNumber: row.over_number,
    ballNumber: row.ball_number,
    batRuns: row.bat_runs,
    extraType: (row.extra_type as Ball["extraType"]) ?? null,
    extraRuns: row.extra_runs,
    totalRuns: row.total_runs,
    isLegal: row.is_legal,
    isWicket: row.is_wicket,
    batter: row.batter,
    bowler: row.bowler,
    commentary: row.commentary ?? null,
    createdAt: row.created_at.toISOString(),
  };
}

export async function replayMissedBalls(
  client: RoomClient,
  since: number
): Promise<number> {
  const match = await matchRepository.getMatch(client.matchId);
  if (!match) throw notFound(`Match ${client.matchId} not found`);

  const rows = await matchRepository.listBallsSince(client.matchId, since);
  let lastSent = since;
  for (const row of rows) {
    if (client.ws.readyState !== client.ws.OPEN) break;
    const ball = toSharedBall(row);
    client.ws.send(
      JSON.stringify({ type: "ball", seq: ball.seq, ball })
    );
    lastSent = ball.seq;
  }
  return lastSent;
}

export { toSharedBall };
