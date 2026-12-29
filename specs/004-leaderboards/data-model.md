# Data Model: Leaderboards and Nicknames

Migration `0003_leaderboards.sql`. Additive only.

## player

| Column | Type | Rule |
|---|---|---|
| device_id | TEXT PK | references `device`, deleted with it |
| name | TEXT, null | shown name; null = not on the boards |
| key | TEXT UNIQUE, null | uniqueness key (research R5) |
| joined_at | TEXT, null | when the current stay on the boards began |
| blocked | 0 or 1 | set by the owner; can't join |
| day, changes | TEXT, INTEGER | changes made on that US Eastern date |

A device with no row has never joined.

## board

One row per closed board: `kind` (`daily` or `survival`), `period` (the date, or the week's Monday), `players`,
`closed_at` (when it was recorded). Primary key `(kind, period)`.

## board_winner

`kind`, `period`, `device_id` (deleted with the device), `score`, `ms`. Several rows after an exact tie. The name
is read from `player`, so a player who leaves is no longer shown.

## Indexes

- `round_daily_date` on `round(daily_date)` where it isn't null.
- `round_mode_day` on `round(mode, day)`.

## Badge

`blockbuster`, rule `boardFirst`, `n` = the fewest players a board needs (2). Awarded with `announced = 0`, so the
start screen's existing note shows it once.
