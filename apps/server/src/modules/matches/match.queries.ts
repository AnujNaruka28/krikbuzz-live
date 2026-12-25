export const matchQueries = {
  listMatches: `
    SELECT id, team_a, team_b, status, state, last_seq, cycle
    FROM matches
    ORDER BY created_at ASC
  `,
  getMatch: `
    SELECT id, team_a, team_b, status, state, last_seq, cycle
    FROM matches
    WHERE id = $1
  `,
  getMatchForUpdate: `
    SELECT id, team_a, team_b, status, state, last_seq, cycle
    FROM matches
    WHERE id = $1
    FOR UPDATE
  `,
  listBallsSince: `
    SELECT b.id, b.match_id, b.seq, b.innings, b.over_number, b.ball_number,
           b.bat_runs, b.extra_type, b.extra_runs, b.total_runs,
           b.is_legal, b.is_wicket, b.batter, b.bowler,
           c.text AS commentary, b.created_at
    FROM balls b
    LEFT JOIN commentary c
      ON c.match_id = b.match_id AND c.ball_seq = b.seq AND c.status = 'ready'
    WHERE b.match_id = $1 AND b.seq > $2
    ORDER BY b.seq ASC
  `,
  getLatestBalls: `
    SELECT b.id, b.match_id, b.seq, b.innings, b.over_number, b.ball_number,
           b.bat_runs, b.extra_type, b.extra_runs, b.total_runs,
           b.is_legal, b.is_wicket, b.batter, b.bowler,
           c.text AS commentary, b.created_at
    FROM balls b
    LEFT JOIN commentary c
      ON c.match_id = b.match_id AND c.ball_seq = b.seq AND c.status = 'ready'
    WHERE b.match_id = $1
    ORDER BY b.seq DESC
    LIMIT $2
  `,
  insertBall: `
    INSERT INTO balls (
      match_id, cycle, seq, innings, over_number, ball_number,
      bat_runs, extra_type, extra_runs, total_runs,
      is_legal, is_wicket, batter, bowler
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    RETURNING id, match_id, seq, innings, over_number, ball_number,
              bat_runs, extra_type, extra_runs, total_runs,
              is_legal, is_wicket, batter, bowler, created_at
  `,
  updateMatchState: `
    UPDATE matches
    SET state = $1::jsonb, last_seq = $2, status = $3, cycle = $4, updated_at = NOW()
    WHERE id = $5
  `,
  pruneOldBalls: `
    DELETE FROM balls
    WHERE match_id = $1 AND cycle < $2
  `,
  upsertDemoMatch: `
    INSERT INTO matches (id, team_a, team_b, status, state, cycle)
    VALUES ($1, $2, $3, 'live', $4::jsonb, 1)
    ON CONFLICT (id) DO NOTHING
  `,
} as const;
