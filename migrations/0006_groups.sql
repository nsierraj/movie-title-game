-- Private groups: specs/010-family-groups/data-model.md. Additive: existing rows keep their values.

-- On the public boards. Everyone who joined before groups existed is.
ALTER TABLE player ADD COLUMN public INTEGER NOT NULL DEFAULT 1 CHECK (public IN (0, 1));

CREATE TABLE player_group (
  -- Chosen by the creator's browser, so a repeated request can't make two groups.
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  -- The invite, without dashes.
  code       TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE group_member (
  -- Grows with each join: the lowest in a group is who manages it.
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id  TEXT NOT NULL REFERENCES player_group(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL REFERENCES device(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL,
  UNIQUE (group_id, device_id)
);
CREATE INDEX group_member_device ON group_member(device_id);

-- Wrong invites entered on `day`, for groups.codeTriesPerDay.
CREATE TABLE invite_try (
  device_id TEXT PRIMARY KEY REFERENCES device(id) ON DELETE CASCADE,
  day       TEXT NOT NULL,
  tries     INTEGER NOT NULL
);
