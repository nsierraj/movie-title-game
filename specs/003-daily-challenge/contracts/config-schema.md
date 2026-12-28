# Contract: Config version 3

| Key | Value | Rule |
|---|---|---|
| `version` | 3 | |
| `daily.mix` | `{ easy: 2, medium: 2, hard: 1 }` (unchanged) | Must total 5; a perfect daily must score 950 |
| `xp.dailyBonus` | 50 | Whole number, 0 or more |
| `badges[]` | `{ id: all-day-ticket, rule: dailyStreak, n: 7 }` | New rule, needs `n` |
| `badges[]` | `{ id: cult-classic, rule: dailyStreak, n: 30 }` | |

`release.minPerDifficulty` must be at least `daily.mix` for each difficulty.

| Rule | Earned when | Just misses |
|---|---|---|
| `dailyStreak` | The run of completed dates ending on this attempt's date is `n` or more | `n - 1` days, or `n` days with a gap |

`perfectClassic`, `zeroClassic`, `classicRoundsOneDay` and `beatPersonalBest` must not fire for a daily.
