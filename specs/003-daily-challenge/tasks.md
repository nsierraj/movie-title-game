# Tasks: Daily Challenge and Sharing (Build Step 3, first slice)

**Input**: design documents in `specs/003-daily-challenge/`

**Tests**: required by the constitution (Workflow gates), so each story starts with its tests.

**Format**: `[ID] [P?] [Story?] Description`. `[P]` means different files and no unfinished dependency.

## Phase 1: Setup

- [X] T001 Run the existing checks on the branch as a baseline: `npm run typecheck`, `npm test`, `npm run test:worker`
- [X] T002 Update `config/game.yaml` to version 3, `src/game/types.ts`, `src/catalog/schema.ts` and `src/catalog/config-rules.ts` per `contracts/config-schema.md`, with rule tests in `tests/unit/config.test.ts`

## Phase 2: Foundational (blocks every story)

- [X] T003 Write `tests/worker/migration.test.ts`: step 2 rows survive `0002_daily.sql`; one active Classic or Survival round; one daily per device and date (FR-025)
- [X] T004 Create `migrations/0002_daily.sql` with data-model.md `daily_challenge.date`, `daily_challenge.en_json`, `daily_challenge.es_json`, `daily_challenge.config_version`, `daily_challenge.created_at`, `daily_movie.date`, `daily_movie.idx`, `daily_movie.movie_id` and `round.daily_date`, plus both indexes
- [X] T005 [P] Add next-midnight and previous-date helpers to `server/day.ts`, with 23- and 25-hour days covered in `tests/unit/day.test.ts` (research R8)
- [X] T006 Add the test-only `now` to `server/context.ts` and `server/index.ts`, ignored unless `TEST_SEED_ENABLED` is `1` (research R7), and pass `?now=` from `src/api/client.ts` or `src/ui/App.tsx`
- [X] T007 In `server/db.ts`, load rounds with a `daily_date` as mode `daily` and add `daily_date IS NULL` to every query on Classic or Survival rounds (data-model.md `round.daily_date`)

## Phase 3: User Story 1 - Play today's challenge (P1) 🎯 MVP

**Goal**: everyone gets the same 5 movies, once a day.

**Independent test**: two devices, same day and language, get the same questions; a perfect run scores 950; neither can play again.

- [X] T008 [P] [US1] Write `tests/unit/daily.test.ts`: 60 dates with the right mix and no repeat within 6 days (SC-001)
- [X] T009 [P] [US1] Write `tests/worker/daily.test.ts`: same challenge, 950 and 145 XP, one attempt across languages and simultaneous starts, resume, pause, finishing after midnight, closing, removed movie, no personal best, and no leak (SC-002, SC-003, SC-004, SC-008)
- [X] T010 [US1] Implement choosing a date's movies in `src/game/daily.ts` (FR-001, FR-003)
- [X] T011 [US1] Implement the stored challenge, replacement of removed movies, and start or resume in `server/routes/daily.ts`; route `/v1/daily` in `server/index.ts` (contracts/api.md)
- [X] T012 [US1] Handle the daily in `server/routes/rounds.ts` and `server/views.ts`: total, ending at the fifth lock, XP bonus, no personal best, closed attempts, resume order (research R4, R5)
- [X] T013 [US1] Make badge rules daily-aware in `src/game/badges.ts`, with cases in `tests/unit/badges.test.ts` (FR-011, FR-012)
- [X] T014 [US1] Add `me.daily` in `server/routes/me.ts` and mirror the shapes in `src/api/types.ts`
- [X] T015 [US1] Add the daily strings to `src/i18n/en.ts` and `src/i18n/es.ts` (contracts/locale-keys.md)
- [ ] T016 [US1] Build `src/ui/DailyCard.tsx` and use it in `src/ui/StartScreen.tsx`; add Pause to `src/ui/QuestionScreen.tsx` and the daily results to `src/ui/ResultsScreen.tsx` (contracts/ui-screens.md)
- [ ] T017 [US1] Wire it up in `src/ui/App.tsx`: start, continue, pause, language of a resumed round, refresh at midnight, and the stale-round fix (research R5)
- [ ] T018 [US1] Write `tests/e2e/daily.spec.ts`: play, reload, pause, play Classic, continue, finish, can't replay

## Phase 4: User Story 2 - Share the result (P2)

**Goal**: a spoiler-free text in the family chat.

**Independent test**: share a finished daily; the text has every part and no title.

- [ ] T019 [P] [US2] Write `tests/unit/share.test.ts`: every part present, both languages, and no title or choice from any catalog movie (SC-005)
- [ ] T020 [US2] Implement the shared text in `src/game/share.ts` (FR-018 to FR-020)
- [ ] T021 [US2] Build `src/ui/ShareButton.tsx` with share sheet, copy and manual fallback; use it on the results screen and daily card (FR-017, FR-021)
- [ ] T022 [US2] Cover share sheet, cancel, copy and manual fallback in `tests/e2e/daily.spec.ts`

## Phase 5: User Story 3 - Keep a streak (P3)

**Goal**: consecutive days add up, with badges at 7 and 30.

**Independent test**: 7 days in a row earns the badge; a skipped day restarts at 1.

- [X] T023 [P] [US3] Add streak tests to `tests/unit/daily.test.ts`: consecutive, gap, late finish, daylight saving, new year (SC-007)
- [X] T024 [P] [US3] Add streak and badge tests to `tests/worker/daily.test.ts` and earn/just-miss pairs to `tests/unit/badges.test.ts`
- [X] T025 [US3] Implement the streak in `src/game/daily.ts` and the `dailyStreak` rule in `src/game/badges.ts` (FR-013, FR-015)
- [ ] T026 [US3] Show the streak on the card, results and `src/ui/ProgressScreen.tsx` (FR-016)

## Phase 6: Polish

- [X] T027 [P] Update `scripts/owner-sql.ts` and `scripts/owner.ts` (`exit-test`, `daily-stats`), with tests in `tests/worker/owner-sql.test.ts` (contracts/owner-tools.md)
- [ ] T028 [P] Run axe on every daily state and check keyboard use in `tests/e2e/accessibility.spec.ts`
- [ ] T029 Update `README.md` and `CLAUDE.md` to describe what is live and the daily
- [ ] T030 Run every check in `quickstart.md` section 2 and fix what fails
- [ ] T031 **Owner task**: approve or edit every value in `specs/003-daily-challenge/contracts/locale-keys.md` before the PR merges
- [ ] T032 **Owner task**: run `npm run owner -- export` just before the PR merges
- [ ] T033 **Owner task**: do the checks in `quickstart.md` section 4 after the deploy

## Dependencies

- Phase 1, then Phase 2, then US1. US2 and US3 both need US1 and don't depend on each other.
- Tests in each story are written before the code they cover.
- T031 and T032 block the merge. T033 follows it.

## Parallel examples

- US1: T008 and T009. After US1: US2 (T019) alongside US3 (T023, T024). Polish: T027 with T028.

## Implementation strategy

US1 alone is playable. Merging deploys, so all three stories ship in one PR once the owner approves the strings.
