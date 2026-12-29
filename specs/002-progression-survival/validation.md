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

## First deploy (T084, 2026-12-28)

Commit `8892d52`; `verify`, `e2e`, `deploy-api` and `deploy-pages` all passed.

| Check | Result |
|---|---|
| `/v1/health` | `{"ok":true,"catalog":40,"config":2}` |
| No catalog title in the shipped files | Pass. The one match is the badge name "Lost in Translation", which is also a movie; the check allows interface text only |
| A Classic round on the live site | Pass: 10 questions, results, XP, a personal best and the first badge. No page errors or failed requests |
| Reload on an open question | The same question came back |
| First question, automated preview of SC-004 | 1.0 s in a fresh Chromium profile throttled to 1.6 Mbps and 150 ms, with two API requests. The owner's phone check (T085) still decides SC-004 |

## Manual checks with the owner (T085, started 2026-12-28)

Row numbers are from quickstart.md §4.

| # | Check | Result |
|---|---|---|
| 3 | First question speed on a phone (SC-004) | Pass (owner, 2026-12-28): under 3 s on mobile data in a private tab. Request count and no preflight were not checked on the phone; the automated run saw two API requests |
| 4 | Install on Android and iPhone | Pass (owner, 2026-12-28): installs on both, the icon and full screen work, and progress on Android matches the browser |
| 5 | Persistence (SC-006) | Pass (owner, 2026-12-28): level, XP, personal bests and badges unchanged after 10 reopens |
| 6 | Connection lost mid-question (SC-005) | Pass (owner, 2026-12-28): worked on every try, after being asked to bring the total to 10; the exact count was not reported |
| 7 | Report flow | Pass (owner, 2026-12-28): a report from a phone showed in `reports`, `confirm` awarded *Crítico de cine*, and the badge appeared at the next visit. The report was a test on *The Sound of Music*: its title, *La novicia rebelde*, is right, so it does not count against SC-008 |
| 8 | Export and delete | Pass (2026-12-28): `delete-device` removed a test device; `export` took 2.4 s, and the dump loads into SQLite with the same row counts as the live database |
| 9 | Cost (SC-007) | Open: check the Cloudflare dashboard on or after 2027-01-11 |
