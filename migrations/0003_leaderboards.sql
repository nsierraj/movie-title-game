-- Leaderboards and nicknames: specs/004-leaderboards/data-model.md.
-- Additive on purpose: boards are read from `round` and `answer`, so no score is copied.

-- A device that has ever joined. Without a name it is on no board.
CREATE TABLE player (
  device_id TEXT PRIMARY KEY REFERENCES device(id) ON DELETE CASCADE,
  name      TEXT,
  -- The name without capitals, accents, spaces or punctuation.
  key       TEXT UNIQUE,
  joined_at TEXT,
  blocked   INTEGER NOT NULL DEFAULT 0 CHECK (blocked IN (0, 1)),
  -- Name changes made on `day`, for nickname.changesPerDay.
  day       TEXT NOT NULL,
  changes   INTEGER NOT NULL DEFAULT 0
);

-- One row per board that has closed. `period` is the date, or the Monday of a Survival week.
CREATE TABLE board (
  kind      TEXT NOT NULL CHECK (kind IN ('daily', 'survival')),
  period    TEXT NOT NULL,
  players   INTEGER NOT NULL,
  closed_at TEXT NOT NULL,
  PRIMARY KEY (kind, period)
);

-- Whoever finished first: more than one row after an exact tie.
CREATE TABLE board_winner (
  kind      TEXT NOT NULL,
  period    TEXT NOT NULL,
  device_id TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  score     INTEGER NOT NULL,
  ms        INTEGER NOT NULL,
  PRIMARY KEY (kind, period, device_id)
);

CREATE INDEX round_daily_date ON round(daily_date) WHERE daily_date IS NOT NULL;
CREATE INDEX round_mode_day ON round(mode, day);
