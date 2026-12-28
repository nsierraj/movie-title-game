-- The daily challenge: specs/003-daily-challenge/data-model.md.
-- Additive on purpose. Rebuilding `round` to change its mode CHECK would drop a table that live
-- answers cascade from, so a daily is a 'classic' row with a daily_date (research R1).

CREATE TABLE daily_challenge (
  date           TEXT PRIMARY KEY,
  en_json        TEXT NOT NULL,
  es_json        TEXT NOT NULL,
  config_version INTEGER NOT NULL,
  created_at     TEXT NOT NULL
);

CREATE TABLE daily_movie (
  date     TEXT NOT NULL REFERENCES daily_challenge(date) ON DELETE CASCADE,
  idx      INTEGER NOT NULL,
  movie_id TEXT NOT NULL,
  PRIMARY KEY (date, idx)
);

ALTER TABLE round ADD COLUMN daily_date TEXT;

-- Still one active Classic or Survival round per device; a daily can wait beside it.
DROP INDEX round_one_active;
CREATE UNIQUE INDEX round_one_active ON round(device_id) WHERE status = 'active' AND daily_date IS NULL;
-- One attempt per device and date (003 FR-005).
CREATE UNIQUE INDEX round_one_daily ON round(device_id, daily_date) WHERE daily_date IS NOT NULL;
