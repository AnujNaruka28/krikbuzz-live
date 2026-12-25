import { pool } from "../../infrastructure/db/pool.js";
import type { InningsSummary } from "@krikbuzz/shared";

export const commentaryRepository = {
  async saveCommentary(
    matchId: string,
    ballSeq: number,
    text: string,
    status: "ready" | "failed" = "ready"
  ) {
    await pool.query(
      `
      INSERT INTO commentary (match_id, ball_seq, text, status)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (match_id, ball_seq)
      DO UPDATE SET text = EXCLUDED.text, status = EXCLUDED.status
      `,
      [matchId, ballSeq, text, status]
    );
  },

  async saveInningsSummary(
    matchId: string,
    cycle: number,
    innings: number,
    highlights: string[],
    stats: Record<string, unknown>
  ): Promise<InningsSummary> {
    const { rows } = await pool.query<{
      id: string;
      match_id: string;
      cycle: number;
      innings: number;
      highlights: string[];
      stats: Record<string, unknown>;
      created_at: Date;
    }>(
      `
      INSERT INTO innings_summaries (match_id, cycle, innings, highlights, stats)
      VALUES ($1, $2, $3, $4::jsonb, $5::jsonb)
      ON CONFLICT (match_id, cycle, innings)
      DO UPDATE SET highlights = EXCLUDED.highlights, stats = EXCLUDED.stats
      RETURNING id, match_id, cycle, innings, highlights, stats, created_at
      `,
      [matchId, cycle, innings, JSON.stringify(highlights), JSON.stringify(stats)]
    );
    const r = rows[0];
    return {
      id: r.id,
      matchId: r.match_id,
      cycle: r.cycle,
      innings: r.innings,
      highlights: r.highlights,
      stats: r.stats,
      createdAt: r.created_at.toISOString(),
    };
  },

  async listInningsSummaries(
    matchId: string,
    cycle: number
  ): Promise<InningsSummary[]> {
    const { rows } = await pool.query<{
      id: string;
      match_id: string;
      cycle: number;
      innings: number;
      highlights: string[];
      stats: Record<string, unknown>;
      created_at: Date;
    }>(
      `
      SELECT id, match_id, cycle, innings, highlights, stats, created_at
      FROM innings_summaries
      WHERE match_id = $1 AND cycle = $2
      ORDER BY innings ASC
      `,
      [matchId, cycle]
    );
    return rows.map((r) => ({
      id: r.id,
      matchId: r.match_id,
      cycle: r.cycle,
      innings: r.innings,
      highlights: r.highlights,
      stats: r.stats,
      createdAt: r.created_at.toISOString(),
    }));
  },
};
