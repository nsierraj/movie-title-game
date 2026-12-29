# Tasks: Decade and Rating Filters

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/](contracts/)

## Phase 1: Rules and config

- [ ] T001 [P] Tests in tests/unit/filter.test.ts: matching, counts for every combination, 1,000 simulated rounds
- [ ] T002 src/game/filter.ts; config version 5 in config/game.yaml, src/game/types.ts, src/catalog/schema.ts, src/catalog/config-rules.ts
- [ ] T003 RC-13 and `rating` in src/catalog/release-check.ts, with tests/unit/release-check.test.ts

## Phase 2: Database

- [ ] T004 migrations/0004_filters.sql (`round.filter_json`), with tests/worker/migration.test.ts

## Phase 3: User Story 1, play only the movies I want (P1)

- [ ] T005 [US1] Worker tests for dealing, refusals, run end and resume in tests/worker/filter.test.ts
- [ ] T006 [US1] Dealing in server/routes/rounds.ts; counts in server/routes/session.ts
- [ ] T007 [US1] src/ui/FilterPicker.tsx, src/ui/StartScreen.tsx, src/ui/App.tsx

## Phase 4: User Story 2, what it counts for (P2)

- [ ] T008 [US2] Worker tests for bests, badge, board and winner in tests/worker/filter.test.ts
- [ ] T009 [US2] Exclusions in server/routes/rounds.ts, server/routes/board.ts, src/game/badges.ts, server/views.ts
- [ ] T010 [US2] Notes on the start and results screens

## Phase 5: User Story 3, keep or clear (P3)

- [ ] T011 [US3] src/storage/device.ts and the clear button, with tests/unit/device.test.ts

## Phase 6: Polish

- [ ] T012 Strings in src/i18n/en.ts, src/i18n/es.ts and contracts/locale-keys.md
- [ ] T013 tests/e2e/filter.spec.ts with axe
- [ ] T014 README.md, CLAUDE.md and PRD v1.6
- [ ] T015 Full check

## Owner tasks

- [ ] T016 **Owner task**: approve the strings
- [ ] T017 **Owner task**: back up the live database before the merge
- [ ] T018 **Owner task**: quickstart.md step 2 on a real phone
