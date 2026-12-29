-- Recovery codes: specs/007-recovery-code/data-model.md. Additive: no existing table changes.

-- One working code per player, without dashes.
CREATE TABLE recovery (
  device_id  TEXT PRIMARY KEY REFERENCES device(id) ON DELETE CASCADE,
  code       TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

-- Wrong codes entered on `day`, for limits.codeTriesPerDay.
CREATE TABLE recovery_try (
  device_id TEXT PRIMARY KEY REFERENCES device(id) ON DELETE CASCADE,
  day       TEXT NOT NULL,
  tries     INTEGER NOT NULL
);
