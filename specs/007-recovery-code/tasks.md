# Tasks: Recovery Code

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/](contracts/)

- [X] T001 migrations/0005_recovery.sql, with tests/worker/migration.test.ts and deletion in tests/worker/owner-sql.test.ts
- [X] T002 `limits.codeTriesPerDay` in config/game.yaml (version 7), src/game/types.ts, src/catalog/schema.ts
- [X] T003 src/game/recovery.ts, with tests/unit/recovery.test.ts
- [X] T004 [US1] [US2] [US3] Worker tests in tests/worker/recovery.test.ts
- [X] T005 [US1] [US2] [US3] server/routes/recovery.ts and its routes in server/index.ts
- [X] T006 [US1] [US2] [US3] src/ui/RecoveryPanel.tsx, src/ui/ProgressScreen.tsx, src/ui/StartScreen.tsx, src/ui/App.tsx, src/api/client.ts
- [X] T007 Strings and the About text, with contracts/locale-keys.md
- [X] T008 tests/e2e/recovery.spec.ts with axe, at 320 pixels too
- [X] T009 README.md, CLAUDE.md and the PRD
- [X] T010 Full check

## Owner tasks

- [X] T011 **Owner task**: approve the strings
- [ ] T012 **Owner task**: back up the live database before the merge, and compare after
- [ ] T013 **Owner task**: quickstart.md step 2 on real devices
