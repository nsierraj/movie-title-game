# Implementation Plan: Daily Challenge and Sharing (Build Step 3, first slice)

**Branch**: `003-daily-challenge` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

The daily is a new kind of round on the step 2 engine. The Worker already deals, checks and scores
rounds; this slice adds:
- **One stored challenge per US Eastern date**, created when the first player starts it. It holds the 5
  movies and the choices for both languages, so everyone gets the same questions.
- **One attempt per device and date**, enforced by a unique index. It is a `round` row with a
  `daily_date`, so answering, revealing, scoring and reporting reuse the step 2 code.
- **A streak** calculated from completed attempts, two badges, and 50 XP for completing.
- **A share button** that builds the text in the browser from the score and right/wrong marks only.
- **A daily card** on the start screen, and a Pause button during a daily.

No new service, dependency or scheduled job.

## Technical Context

**Language/Version**: TypeScript 7.1, Node 26, Cloudflare Workers runtime. Unchanged from step 2.

**Primary Dependencies**: Preact 11, Vite 8, wrangler 4.177. Nothing added.

**Storage**: D1, with one additive migration (`0002_daily.sql`, [data-model.md](./data-model.md)). No
new browser storage keys.

**Testing**: Vitest `unit` and `worker` projects, and Playwright with axe. New: a test-only clock (R7).

**Target Platform**: as step 2.

**Project Type**: static front end and serverless API in one repository.

**Performance Goals**: first daily question in under 3 s on 4G, with two requests (session, start) and no
preflight. Browser JS stays within 50 KB gzipped.

**Constraints**: $0 a month; no answer leaves the server before the lock; bilingual parity; live players'
data must survive the migration.

**Scale/Scope**: 5 to 20 players, 40 movies, one more endpoint, about 25 locale keys, 2 badges.

No NEEDS CLARIFICATION items remain. Decisions are in [research.md](./research.md) (R1 to R9).

## Constitution Check

*Checked against v1.2.0, before research and again after design.*

| Principle | How this plan complies | Pre | Post |
|---|---|---|---|
| I. Title accuracy | Only approved movies are dealt. If a movie in today's stored challenge loses approval, later attempts get a replacement (R3). Reports work on the daily's reveal card. | ✅ | ✅ |
| II. Fair questions | Choices come from the same `buildQuestion` the release check covers. | ✅ | ✅ |
| III. Bilingual parity | Every string is in both locale files ([locale-keys.md](./contracts/locale-keys.md)), all [Proposed] until the owner approves. Resuming a round switches the interface to that round's language. | ✅ | ✅ |
| IV. Server holds the answers | The challenge is stored server-side and chosen at random, so the public code can't predict it (R2). The same view builders and no-leak test cover the daily. Score, XP and streak are server-made. | ✅ | ✅ |
| V. Tunable without code | Mix, completion XP and streak lengths are in `config/game.yaml` version 3. The 950 check stays. | ✅ | ✅ |
| VI. Accessible, fast, free | Marks differ by symbol as well as color; axe covers the new states; no new cost. | ✅ | ✅ |
| VII. Prove before building | Step 2's exit test hasn't finished. The owner recorded an early start in PRD section 13, which v1.2.0 allows. Leaderboards, filters and the rest stay out. | ✅ | ✅ |
| Privacy | Adds only daily results per device ID. Sharing sends nothing to the server. About text updated. | ✅ | ✅ |
| Workflow gates | Choice rules, config-driven scoring, no-leak and locale tests all extend to the daily. | ✅ | ✅ |

**Result**: pass, nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/003-daily-challenge/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/
│   ├── api.md              # /v1/daily and changed shapes
│   ├── config-schema.md    # config version 3
│   ├── ui-screens.md       # daily card, pause, results, share
│   ├── locale-keys.md      # new strings [Proposed]
│   └── owner-tools.md      # exit-test change, daily-stats
├── checklists/requirements.md
└── tasks.md                # /speckit-tasks, not created here
```

### Source Code (new and changed paths)

```text
migrations/0002_daily.sql       # new
config/game.yaml                # version 3
server/
├── index.ts                    # route /v1/daily; test clock
├── context.ts                  # clock can be set in tests
├── day.ts                      # + next midnight, previous date
├── db.ts                       # rounds load as mode 'daily'; daily queries
├── views.ts                    # totals and Results for the daily
└── routes/
    ├── daily.ts                # new: challenge, start or resume, daily status
    ├── rounds.ts               # ending, closing, resume order
    └── me.ts                   # me.daily
src/
├── game/
│   ├── daily.ts                # new: choose movies, streak
│   ├── share.ts                # new: shared text
│   ├── badges.ts, types.ts     # daily mode, dailyStreak rule
├── catalog/schema.ts, config-rules.ts
├── api/types.ts
├── i18n/en.ts, es.ts
└── ui/
    ├── DailyCard.tsx, ShareButton.tsx   # new
    ├── App.tsx, StartScreen.tsx, QuestionScreen.tsx, ResultsScreen.tsx, ProgressScreen.tsx
scripts/owner.ts, owner-sql.ts
tests/unit/{daily,share}.test.ts, tests/worker/{daily,migration}.test.ts, tests/e2e/daily.spec.ts
README.md, CLAUDE.md            # describe what is live
```

**Structure Decision**: unchanged from step 2. Pure rules go in `src/game/`, queries and flow in `server/`.

## Order of work

1. Migration, config and pure rules, each with tests.
2. Worker: challenge, attempt, streak, badges.
3. UI: daily card, play, results, pause.
4. Sharing.
5. Owner approves the strings. This must happen **before the PR merges**, because merging deploys.
6. Phone checks on the live site right after the deploy.

## Risks

| Risk | Response |
|---|---|
| The migration runs on live data | It only adds a column, a table and indexes. A probe on local D1 on 2026-12-28 kept all rows (R1). Export the live database before merging |
| CI applies the migration a moment before the new Worker | The old Worker works with the new schema: it never writes `daily_date` |
| Rolling back the Worker after dailies exist | The old Worker would read a daily as a Classic round. Fix forward instead, and keep the export |
| Easy movies repeat from day 7 | Accepted in the spec; grow the catalog next |
| `navigator.share` behaves differently per device | Fall back to copying, then to selectable text; check on real phones (quickstart) |
