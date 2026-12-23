export const askQueries = {
  topScorer: `
    SELECT batter, SUM(bat_runs)::int AS runs,
           COUNT(*) FILTER (WHERE is_wicket)::int AS wickets
    FROM balls
    WHERE match_id = $1 AND innings = $2 AND batter IS NOT NULL
    GROUP BY batter
    ORDER BY runs DESC, batter ASC
    LIMIT 1
  `,
  topScorerAll: `
    SELECT batter, SUM(bat_runs)::int AS runs
    FROM balls
    WHERE match_id = $1 AND innings = $2 AND batter IS NOT NULL
    GROUP BY batter
    ORDER BY runs DESC
    LIMIT 5
  `,
  bestBowler: `
    SELECT bowler, COUNT(*) FILTER (WHERE is_wicket)::int AS wickets,
           COALESCE(SUM(total_runs), 0)::int AS runs_conceded
    FROM balls
    WHERE match_id = $1 AND innings = $2 AND bowler IS NOT NULL
    GROUP BY bowler
    ORDER BY wickets DESC, runs_conceded ASC
    LIMIT 1
  `,
  recentBalls: `
    SELECT over_number, ball_number, bat_runs, extra_type, extra_runs,
           total_runs, is_wicket, batter, bowler
    FROM balls
    WHERE match_id = $1
    ORDER BY seq DESC
    LIMIT $2
  `,
} as const;
