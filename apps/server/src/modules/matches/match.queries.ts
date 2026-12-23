export const matchQueries = {
  listMatches: `
    SELECT id, team_a, team_b, status, state, last_seq
    FROM matches
    ORDER BY created_at ASC
  `,
  getMatch: `
    SELECT id, team_a, team_b, status, state, last_seq
    FROM matches
    WHERE id = $1
  `,
  getMatchForUpdate: `
    SELECT id, team_a, team_b, status, state, last_seq
    FROM matches
    WHERE id = $1
    FOR UPDATE
  `,
  listBallsSince: `
    SELECT id, match_id, seq, innings, over_number, ball_number,
           bat_runs, extra_type, extra_runs, total_runs,
           is_legal, is_wicket, batter, bowler, created_at
    FROM balls
    WHERE match_id = $1 AND seq > $2
    ORDER BY seq ASC
  `,
  getLatestBalls: `
    SELECT id, match_id, seq, innings, over_number, ball_number,
           bat_runs, extra_type, extra_runs, total_runs,
           is_legal, is_wicket, batter, bowler, created_at
    FROM balls
    WHERE match_id = $1
    ORDER BY seq DESC
    LIMIT $2
  `,
  insertBall: `
    INSERT INTO balls (
      match_id, seq, innings, over_number, ball_number,
      bat_runs, extra_type, extra_runs, total_runs,
      is_legal, is_wicket, batter, bowler
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    RETURNING id, match_id, seq, innings, over_number, ball_number,
              bat_runs, extra_type, extra_runs, total_runs,
              is_legal, is_wicket, batter, bowler, created_at
  `,
  updateMatchState: `
    UPDATE matches
    SET state = $1::jsonb, last_seq = $2, status = $3, updated_at = NOW()
    WHERE id = $4
  `,
  upsertDemoMatch: `
    INSERT INTO matches (id, team_a, team_b, status, state)
    VALUES ($1, $2, $3, 'live', $4::jsonb)
    ON CONFLICT (id) DO NOTHING
  `,
} as const;
