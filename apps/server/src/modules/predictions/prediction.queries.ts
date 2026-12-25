export const predictionQueries = {
  insertPrediction: `
    INSERT INTO predictions (user_id, match_id, cycle, innings, over_number, bucket)
    VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT (user_id, match_id, cycle, innings, over_number) DO NOTHING
    RETURNING id, user_id, match_id, cycle, innings, over_number, bucket, points, scored
  `,
  getPrediction: `
    SELECT id, user_id, match_id, cycle, innings, over_number, bucket, points, scored
    FROM predictions
    WHERE user_id = $1 AND match_id = $2 AND cycle = $3 AND innings = $4 AND over_number = $5
  `,
  listMine: `
    SELECT id, user_id, match_id, cycle, innings, over_number, bucket, points, scored
    FROM predictions
    WHERE user_id = $1 AND match_id = $2 AND cycle = $3
    ORDER BY innings DESC, over_number DESC
  `,
  getPredictionsForOver: `
    SELECT id, user_id, bucket, points
    FROM predictions
    WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_number = $4 AND scored = FALSE
  `,
  overRuns: `
    SELECT COALESCE(SUM(total_runs), 0)::int AS runs
    FROM balls
    WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND over_number = $4
  `,
  scorePrediction: `
    UPDATE predictions SET points = $2, scored = TRUE
    WHERE id = $1
  `,
  leaderboard: `
    SELECT p.user_id, u.name,
           COALESCE(SUM(p.points), 0)::int AS points,
           COUNT(*) FILTER (WHERE p.points = 10)::int AS correct,
           COUNT(*) FILTER (WHERE p.points = 3)::int AS near
    FROM predictions p
    JOIN users u ON u.id = p.user_id
    WHERE p.match_id = $1
    GROUP BY p.user_id, u.name
    ORDER BY points DESC, correct DESC, u.name ASC
    LIMIT 100
  `,
} as const;
