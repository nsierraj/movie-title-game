# Tasks: Sound

**Input**: [plan.md](plan.md), [spec.md](spec.md), [contracts/](contracts/)

## Phase 1: The player (US1, US2)

- [X] T001 [US1] Unit tests in tests/unit/sound.test.ts: off starts nothing, one at a time, late and failed sounds, length
- [X] T002 [US1] src/audio/sound.ts
- [X] T003 [US2] Setting in src/storage/device.ts, with tests in tests/unit/device.test.ts

## Phase 2: In the game (US1, US2)

- [X] T004 [US1] tests/e2e/sound.spec.ts: each moment once, silent when off, nothing on reload, axe, 320 pixels
- [X] T005 [US2] src/ui/SoundButton.tsx and its styles; start, question and results screens
- [X] T006 [US1] src/ui/App.tsx

## Phase 3: Polish

- [X] T007 String in src/i18n/en.ts, src/i18n/es.ts and contracts/locale-keys.md
- [X] T008 README.md, CLAUDE.md and the PRD
- [X] T009 Full check

## Phase 4: After the owner's phone check

- [X] T012 Silent mode hint: src/ui/SoundButton.tsx, both locale files, tests/e2e/sound.spec.ts

## Owner tasks

- [X] T010 **Owner task**: listen to the four sounds and approve them and the string
- [X] T011 **Owner task**: quickstart.md step 2 on a real phone
