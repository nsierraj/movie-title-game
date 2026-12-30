# Tasks: Catalog Review Tool

**Input**: [plan.md](plan.md), [spec.md](spec.md), [contracts/](contracts/)

## Phase 1: The file and the checks

- [X] T001 Unit tests in tests/unit/review.test.ts: one movie replaced, everything else untouched, every blocking rule
- [X] T002 src/catalog/review.ts

## Phase 2: The server

- [X] T003 scripts/review.ts: state, save, version, host and origin checks; `npm run review`

## Phase 3: The page (US1, US2, US3)

- [X] T004 [US1] tests/e2e/review.spec.ts: approve, reject and skip drafts; the file has only those changes
- [X] T005 [US2] The same file: search, edit with live checks, refused saves, unsaved changes, a changed file
- [X] T006 [US3] The same file: minimums, the warning before breaking one, changes since the last release
- [X] T007 review/index.html, review/main.tsx, review/styles.css

## Phase 4: Polish

- [X] T008 README.md, CLAUDE.md, the PRD and contracts/review-tool.md
- [X] T009 Full check; the public page is unchanged

## Owner tasks

- [X] T010 **Owner task**: quickstart.md step 2
