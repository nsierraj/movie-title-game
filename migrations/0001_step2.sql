-- Step 2 schema: specs/002-progression-survival/data-model.md.
-- No column holds an IP address or anything derived from one (research R13).

CREATE TABLE device (
  id           TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE round (
  id             TEXT PRIMARY KEY,
  device_id      TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  mode           TEXT NOT NULL CHECK (mode IN ('classic', 'survival')),
  start_lang     TEXT NOT NULL CHECK (start_lang IN ('en', 'es')),
  status         TEXT NOT NULL CHECK (status IN ('active', 'finished', 'completed', 'abandoned')),
  config_version INTEGER NOT NULL,
  lives_left     INTEGER,
  next_idx       INTEGER NOT NULL DEFAULT 0,
  score          INTEGER NOT NULL DEFAULT 0,
  combo          INTEGER NOT NULL DEFAULT 0,
  correct        INTEGER NOT NULL DEFAULT 0,
  xp_awarded     INTEGER,
  -- 1 once /v1/session has returned this round's results for resuming (FR-022).
  results_seen   INTEGER NOT NULL DEFAULT 0 CHECK (results_seen IN (0, 1)),
  started_at     TEXT NOT NULL,
  ended_at       TEXT,
  day            TEXT
);
CREATE INDEX round_device ON round(device_id, started_at);
-- At most one active round per device (FR-022).
CREATE UNIQUE INDEX round_one_active ON round(device_id) WHERE status = 'active';

CREATE TABLE round_question (
  round_id     TEXT NOT NULL REFERENCES round(id) ON DELETE CASCADE,
  idx          INTEGER NOT NULL,
  movie_id     TEXT NOT NULL,
  difficulty   TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  choices_json TEXT NOT NULL,
  titles_json  TEXT NOT NULL,
  shown_at     TEXT,
  PRIMARY KEY (round_id, idx)
);

CREATE TABLE answer (
  round_id     TEXT NOT NULL,
  idx          INTEGER NOT NULL,
  choice       INTEGER NOT NULL CHECK (choice BETWEEN 0 AND 3),
  correct      INTEGER NOT NULL CHECK (correct IN (0, 1)),
  picked_types TEXT NOT NULL,
  points       INTEGER NOT NULL,
  combo_after  INTEGER NOT NULL,
  answered_at  TEXT NOT NULL,
  ms           INTEGER,
  PRIMARY KEY (round_id, idx),
  FOREIGN KEY (round_id, idx) REFERENCES round_question(round_id, idx) ON DELETE CASCADE
);

CREATE TABLE progress (
  device_id       TEXT PRIMARY KEY REFERENCES device(id) ON DELETE CASCADE,
  xp              INTEGER NOT NULL DEFAULT 0,
  best_classic    INTEGER,
  best_survival   INTEGER,
  rounds_finished INTEGER NOT NULL DEFAULT 0,
  spain_rejected  INTEGER NOT NULL DEFAULT 0,
  literal_picked  INTEGER NOT NULL DEFAULT 0,
  langs_finished  TEXT NOT NULL DEFAULT '[]',
  last_day        TEXT
);

CREATE TABLE movie_correct (
  device_id TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  movie_id  TEXT NOT NULL,
  PRIMARY KEY (device_id, movie_id)
);

CREATE TABLE play_day (
  device_id TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  day       TEXT NOT NULL,
  mode      TEXT NOT NULL CHECK (mode IN ('classic', 'survival')),
  rounds    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (device_id, day, mode)
);

CREATE TABLE badge_award (
  device_id  TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  badge_id   TEXT NOT NULL,
  round_id   TEXT,
  awarded_at TEXT NOT NULL,
  announced  INTEGER NOT NULL DEFAULT 0 CHECK (announced IN (0, 1)),
  PRIMARY KEY (device_id, badge_id)
);

CREATE TABLE report (
  id          TEXT PRIMARY KEY,
  device_id   TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  movie_id    TEXT NOT NULL,
  start_lang  TEXT NOT NULL CHECK (start_lang IN ('en', 'es')),
  created_at  TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'confirmed', 'dismissed')),
  resolved_at TEXT,
  UNIQUE (device_id, movie_id)
);
