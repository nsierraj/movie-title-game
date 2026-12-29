# Tasks: Leaderboards and Nicknames

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/](contracts/)

## Phase 1: Rules and config

- [X] T001 [P] Tests for weeks, ranking and ties in tests/unit/board.test.ts
- [X] T002 [P] Tests for nickname cleaning, length and key in tests/unit/nickname.test.ts
- [X] T003 [P] Word filter tests: 50 names per language and 100 common names, in tests/unit/word-filter.test.ts
- [X] T004 Implement src/game/board.ts, src/game/nickname.ts and server/word-filter.ts
- [X] T005 Config version 4 in config/game.yaml, src/game/types.ts, src/catalog/schema.ts and src/catalog/config-rules.ts; rule `boardFirst` in src/game/badges.ts

## Phase 2: Database

- [X] T006 migrations/0003_leaderboards.sql per data-model.md (`player.key`, `player.blocked`, `board.kind`), with tests/worker/migration.test.ts

## Phase 3: User Story 1, join after a score (P1)

- [X] T007 [US1] Worker tests for joining, errors, races, limits and results rank in tests/worker/board.test.ts
- [X] T008 [US1] server/routes/nickname.ts, `me.player` in server/routes/me.ts and `Results.board` in server/views.ts
- [X] T009 [US1] src/ui/NicknameForm.tsx and the offer in src/ui/ResultsScreen.tsx

## Phase 4: User Story 2, the boards (P2)

- [X] T010 [US2] Worker tests for order, best run, week edges, paging, previous winner and key set in tests/worker/board.test.ts
- [X] T011 [US2] server/routes/board.ts and routing in server/index.ts
- [X] T012 [US2] src/ui/BoardScreen.tsx, the link in src/ui/StartScreen.tsx, state in src/ui/App.tsx, styles

## Phase 5: User Story 3, Taquillazo (P3)

- [X] T013 [US3] Worker tests for closing, ties, one player, overtaking, joining late and announcing once
- [X] T014 [US3] Settling closed boards in server/routes/board.ts

## Phase 6: User Story 4, change, leave, remove (P4)

- [X] T015 [US4] Worker tests for changing, leaving and the owner's SQL
- [X] T016 [US4] Change and leave in src/ui/BoardScreen.tsx; commands in scripts/owner.ts and scripts/owner-sql.ts

## Phase 7: Polish

- [X] T017 Strings in src/i18n/en.ts, src/i18n/es.ts and contracts/locale-keys.md, including About
- [X] T018 Browser tests with axe in tests/e2e/board.spec.ts
- [X] T019 README.md, CLAUDE.md and PRD v1.5
- [X] T020 Full check: typecheck, unit, Worker, browser, build and size

## Owner tasks

- [X] T021 **Owner task**: approve the strings in contracts/locale-keys.md
- [ ] T022 **Owner task**: back up the live database before the merge
- [ ] T023 **Owner task**: quickstart.md step 4 on real phones after the deploy

## Dependencies

Phases 1 and 2 come first. Stories 2 and 3 share server/routes/board.ts, so they run in order. T021 and T022
block the merge.
