# Validation: step 2

Results of the checks in [quickstart.md](./quickstart.md) and the tasks that ask for a record here.
No personal names: this repo is public.

## Survival simulation (T078, 2026-12-28)

500 seeded runs that answer everything right, using `nextMovie` with the real 40-movie catalog and
config, seeds 1 to 500.

| Check | Result |
|---|---|
| Questions per run | 40 in all 500 runs (every movie once) |
| `hard-to-beat` (25 right) reachable | Yes, in every run |
| Runs that repeat a movie | 0 |
| Wrong difficulty in questions 1 to 29 | 0. From question 30 on, all 14 hard movies are used and the run borrows |

The same holds when each run remembers what earlier runs showed. In that case, runs of 8 to 29
questions opened with all 12 easy movies over time. Only a player who clears all 40 movies every time
would keep getting the same opening movie.
