-- Progress in private groups: specs/014-group-progress/spec.md. Additive: existing rows keep their values.

-- What the player's groups see of their progress: 1 all that is shared, 0 nothing, NULL nothing until they're told.
ALTER TABLE player ADD COLUMN progress INTEGER CHECK (progress IN (0, 1));
