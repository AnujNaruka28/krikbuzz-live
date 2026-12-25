-- Support looping demo match forever with strictly monotonic seq.

ALTER TABLE matches ADD COLUMN IF NOT EXISTS cycle INT NOT NULL DEFAULT 1;
ALTER TABLE balls ADD COLUMN IF NOT EXISTS cycle INT NOT NULL DEFAULT 1;
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS cycle INT NOT NULL DEFAULT 1;

ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_status_check;
ALTER TABLE matches ADD CONSTRAINT matches_status_check
  CHECK (status IN ('scheduled', 'live', 'innings_break', 'completed'));

ALTER TABLE predictions
  DROP CONSTRAINT IF EXISTS predictions_user_id_match_id_innings_over_number_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'predictions_user_match_cycle_innings_over_key'
  ) THEN
    ALTER TABLE predictions
      ADD CONSTRAINT predictions_user_match_cycle_innings_over_key
      UNIQUE (user_id, match_id, cycle, innings, over_number);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_balls_match_cycle_innings
  ON balls (match_id, cycle, innings);

CREATE INDEX IF NOT EXISTS idx_predictions_match_cycle
  ON predictions (match_id, cycle, innings, over_number);
