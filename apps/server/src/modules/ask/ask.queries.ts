export const askQueries = {
  batterStats: `
    SELECT batter,
           COALESCE(SUM(bat_runs), 0)::int AS runs,
           COUNT(*) FILTER (WHERE extra_type IS DISTINCT FROM 'wide')::int AS balls,
           COUNT(*) FILTER (WHERE bat_runs = 4)::int AS fours,
           COUNT(*) FILTER (WHERE bat_runs = 6)::int AS sixes,
           BOOL_OR(is_wicket) AS out
    FROM balls
    WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND batter IS NOT NULL
    GROUP BY batter
    ORDER BY runs DESC, balls ASC, batter ASC
  `,
  bowlerStats: `
    SELECT bowler,
           COUNT(*) FILTER (WHERE is_legal)::int AS legal_balls,
           COALESCE(SUM(total_runs) FILTER (WHERE extra_type NOT IN ('bye', 'legbye') OR extra_type IS NULL), 0)::int AS runs_conceded,
           COUNT(*) FILTER (WHERE is_wicket)::int AS wickets
    FROM balls
    WHERE match_id = $1 AND cycle = $2 AND innings = $3 AND bowler IS NOT NULL
    GROUP BY bowler
    ORDER BY wickets DESC, runs_conceded ASC, bowler ASC
  `,
  boundaries: `
    SELECT COUNT(*) FILTER (WHERE bat_runs = 4)::int AS fours,
           COUNT(*) FILTER (WHERE bat_runs = 6)::int AS sixes,
           COALESCE(SUM(extra_runs), 0)::int AS extras,
           COUNT(*)::int AS total_balls
    FROM balls
    WHERE match_id = $1 AND cycle = $2 AND innings = $3
  `,
  biggestOver: `
    SELECT over_number, COALESCE(SUM(total_runs), 0)::int AS runs
    FROM balls
    WHERE match_id = $1 AND cycle = $2 AND innings = $3
    GROUP BY over_number
    ORDER BY runs DESC, over_number ASC
    LIMIT 1
  `,
  recentBalls: `
    SELECT over_number, ball_number, bat_runs, extra_type, extra_runs,
           total_runs, is_wicket, batter, bowler
    FROM balls
    WHERE match_id = $1 AND cycle = $2
    ORDER BY seq DESC
    LIMIT $3
  `,
} as const;
