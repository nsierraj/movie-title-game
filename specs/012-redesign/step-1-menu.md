# Permanent menu and saved rounds: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every section is one tap away on every screen, and leaving a Classic or Survival round saves it.

**Architecture:** The server already keeps an unfinished round; it gains a summary in `me` and a call that returns it. The page
gets one function that changes screens, which also saves the open round, keeps the browser's history and refreshes progress.

**Tech stack:** Preact page, Cloudflare Worker and D1, as today. No new package, no migration.

**Spec:** [design.md](design.md), "Step 1". Native execution, approved by the owner with the design on 2026-12-30.

## Global constraints

- Four sections: Jugar, Tabla, Progreso, Más (Play, Leaderboard, Progress, More). Bottom on phones, side from 800 px. At least 44 px tall.
- The current section is marked by more than color. Keyboard and screen reader work in both languages. Fits 320 px.
- One saved Classic or Survival round. Starting another asks first. The daily is separate. A dropped round gives no XP.
- The answer is never sent before the lock. The page's script stays under 50 KB gzipped. The old page works with the new server.
- Mexican Spanish. The owner approves the text in [contracts/locale-keys.md](contracts/locale-keys.md).

## Review focus

1. Leaving while an answer is on its way: the reply must not pull the player back into the round. (Task 2)
2. Play tapped before the server has said a round is saved: it must ask, or open it, never drop it. (Task 2)
3. The phone's Back button from a section, a group or a round: the previous section, not out of the game. (Task 2)
4. A saved round that was finished or dropped in another tab: back to the home, without an error loop. (Task 2)
5. A reload on Tabla or Más: that section again, not the round. (Task 2)

## Task 1: the server names the saved round

**Files:** `server/db.ts`, `server/routes/me.ts`, `server/routes/rounds.ts`, `server/index.ts`, `src/api/types.ts`; test `tests/worker/saved-round.test.ts`

**Produces:** `SavedRound = { roundId: string; mode: 'classic' | 'survival'; idx: number; total: number | null; score: number }`;
`Me.saved: SavedRound | null`; `POST /v1/rounds/resume` with `{ deviceId }` returns `Current`, `{}` when nothing is saved.

- [X] Tests: `saved` is null at first, follows a round's question and score, and is null once it ends; with a daily open too,
  `resume` returns the Classic round; an answered question comes back as its reveal; an unanswered one carries no answer;
  another device's round is never returned; a new round replaces the saved one.
- [X] Run `npm run test:worker`: the new tests fail. Implement. Run again: all pass. Commit.

## Task 2: the menu, the saved round and the history

**Files:** create `src/ui/Menu.tsx`, `src/ui/MoreScreen.tsx`, `src/ui/SavedRound.tsx`, `src/ui/LanguageSwitch.tsx`; change `App.tsx`,
`StartScreen.tsx`, `BoardScreen.tsx`, `ProgressScreen.tsx`, `QuestionScreen.tsx`, `RecoveryPanel.tsx`, `SoundButton.tsx`, `styles.css`,
`src/i18n/en.ts`, `src/i18n/es.ts`; test `tests/e2e/menu.spec.ts` and the specs that used the old links

**Produces:** `type Section = 'play' | 'board' | 'progress' | 'more'`; `Menu({ language, current, onGo })`;
`SavedRound({ language, saved, busy, onContinue })`; in `App`, `open(screen, replace?)` for every change of screen.

- [X] Tests, one per line of the review focus, plus: leave a round for each section and continue it at the same movie; the question
  before dropping a round (continue, start another, cancel); the menu on every screen, by keyboard, with axe, at 320 px and at 1200 px.
- [X] Implement. Remove the start screen's links, the "Back" buttons of Tabla and Progreso, and the daily's "Pause".
- [X] Update the old specs. Run `npm test` and `npx playwright test`: all pass. Commit.

## Task 3: documents and the full check

- [X] PRD v1.13 with the redesign in scope; README.md and CLAUDE.md; T010 ticked in `specs/011-hints/tasks.md`.
- [X] `npm test`, `npm run test:worker`, `npx playwright test`, `npm run build`, `npm run size`. Screenshots of each screen, checked. Commit.

## Owner tasks

- [X] Approve the text and the screens
- [ ] Approve the release: back up the live database, merge, compare
- [ ] Try it on a phone
