# Contract: Owner tools

| Command | Change |
|---|---|
| `exit-test` | Counts distinct `round.day` values of finished rounds instead of reading `play_day`, so dailies count. For Classic and Survival the result is the same as before |
| `daily-stats --since YYYY-MM-DD [--exclude <id-prefix>…]` | New, read-only. Per date: devices that started, devices that finished, average right. Then how many devices finished 3 or more dailies in the 7 days from `--since` (SC-010) |
| `delete-device`, `export` | No change needed: attempts are `round` rows and cascade, and the export dumps every table. Tests confirm it |

An export contains the current challenge's answers, so keep it private (`exports/` is git-ignored).
