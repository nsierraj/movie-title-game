# Data Model: Daily Challenge and Sharing

Extends [../002-progression-survival/data-model.md](../002-progression-survival/data-model.md).
Migration: `migrations/0002_daily.sql`, additive only.

## `daily_challenge` (new)

| Column | Type | Notes |
|---|---|---|
| `date` | TEXT PK | US Eastern date, `YYYY-MM-DD` |
| `en_json` | TEXT NOT NULL | 5 stored questions for an English start: movie ID, difficulty, choices, titles |
| `es_json` | TEXT NOT NULL | The same movies in the same order for a Spanish start |
| `config_version` | INTEGER NOT NULL | |
| `created_at` | TEXT NOT NULL | |

Holds answers, so it is only ever read by the Worker. No device data.

## `daily_movie` (new)

| Column | Type | Notes |
|---|---|---|
| `date` | TEXT | FK to `daily_challenge`, cascade |
| `idx` | INTEGER | 0 to 4 |
| `movie_id` | TEXT NOT NULL | Last use = `MAX(date)` per movie (FR-003) |

Primary key `(date, idx)`.

## `round` (changed)

- New column `daily_date TEXT NULL`: the challenge date, or NULL for Classic and Survival. The stored `mode`
  of a daily is `classic` ([research R1](./research.md)); loaded rows get mode `daily`.
- `round_one_active` becomes: one active round per device **where `daily_date IS NULL`**.
- New unique index `round_one_daily` on `(device_id, daily_date)` where `daily_date IS NOT NULL`. This is what
  enforces one attempt per date (FR-005).
- `day` stays the date the round **ended**, so a daily finished after midnight has `day` one later than
  `daily_date`. *El regreso* uses `day`; the streak uses `daily_date`.

Every query that filters on `mode = 'classic'` in `round` must also require `daily_date IS NULL`.

## What a completed daily changes

| Data | Change |
|---|---|
| `progress.xp` | + floor(score / 10) + `xp.dailyBonus` |
| `rounds_finished`, `spain_rejected`, `literal_picked`, `langs_finished`, `last_day`, `movie_correct` | As any round |
| `best_classic`, `best_survival`, `play_day` | Not touched |
| `badge_award` | Badges not tied to a mode, plus `dailyStreak` |

Starting a daily doesn't count toward `limits.roundsPerDevicePerDay`. Its movies do count as recently shown
for Classic and Survival.

## Attempt states

```text
(none) --start--> active --5th answer locks--> finished
                  active --start a newer daily--> abandoned
                  active, date before yesterday --> closed (treated as abandoned; no write needed)
```

`finished` and `abandoned` are final. Starting again on a `finished` date returns its results.

## Derived values

- **Marks**: `answer.correct` in `idx` order.
- **Streak**: consecutive `daily_date` values of finished attempts, ending today or yesterday.
- **Completion XP**: 950 gives 95 + 50 = 145.
