# Tasks: Private Family Groups

**Input**: [plan.md](plan.md), [spec.md](spec.md), [data-model.md](data-model.md), [contracts/](contracts/)

- [X] T001 PRD v1.11 and constitution 1.3.0, as the owner approved
- [X] T002 migrations/0006_groups.sql, with tests/worker/migration.test.ts
- [X] T003 `groups` in config/game.yaml (version 8), src/game/types.ts, src/catalog/schema.ts, src/catalog/config-rules.ts
- [X] T004 Code length in src/game/recovery.ts and name limits in src/game/nickname.ts, with their unit tests
- [X] T005 [US1] [US2] [US3] Worker tests in tests/worker/groups.test.ts
- [X] T006 [US2] Public flag in server/routes/nickname.ts and server/routes/board.ts
- [X] T007 [US1] [US3] server/routes/groups.ts, group boards, results and recovery
- [X] T008 [US1] [US2] [US3] Screens: src/ui/GroupScreen.tsx, InviteScreen.tsx, GroupForm.tsx, BoardScreen.tsx, BoardNote.tsx, App.tsx
- [X] T009 Strings and the About text, with contracts/locale-keys.md
- [X] T010 tests/e2e/groups.spec.ts with axe, at 320 pixels too
- [X] T011 Owner's tools: groups, rename-group, delete-group, remove-member, with tests/worker/owner-sql.test.ts
- [X] T012 README.md, CLAUDE.md
- [X] T013 Full check

## Owner tasks

- [ ] T014 **Owner task**: approve the strings
- [ ] T015 **Owner task**: back up the live database before the merge, and compare after
- [ ] T016 **Owner task**: quickstart.md step 2 on real devices
