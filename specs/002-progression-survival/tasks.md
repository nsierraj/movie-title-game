---

description: "Task list for Progression and Survival (build step 2)"
---

# Tasks: Progression and Survival (Build Step 2)

**Input**: Design documents from `specs/002-progression-survival/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The constitution requires four tests before merge:
- choice rules on every movie;
- config-driven scoring with the 2,825 and 950 maximums;
- no answer leaking before the lock;
- locale completeness.

The spec also requires a passing and a just-missing test for every badge (SC-003). Within each
phase, write the test tasks first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story in priority order: US1 (P1), US2 (P1), US3 (P2),
US4 (P3), US5 (P4). Growing the catalog (FR-025, FR-026) is its own phase without a story label,
because every story uses it and most of the work is the owner's review.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1 to US5)
- Paths are relative to the repository root. The layout is in plan.md, "Source Code".

## Ground rules for every task

- Step 1's rules still hold: explicit `.ts`/`.tsx` imports; only erasable type syntax; pure logic
  in `src/game/` with injected randomness; every string in `src/i18n/` (American English and
  Mexican Spanish, tú); expected test values read from `config/game.yaml`; `zod` and `yaml` only
  at build time.
- **Browser code never sees answers.** No file under `src/ui/`, `src/api/`, `src/storage/` or
  `src/main.tsx` imports `src/generated/catalog.json` or anything in `server/` (contracts/api.md,
  "No-leak rule").
- **Server code never trusts the browser.** The Worker takes only IDs, a mode, a language and a
  choice position from requests. Scores, XP, progress and badges are always calculated
  server-side.
- **Store only what data-model.md lists.** No IP address, user agent or location, not even
  hashed (research R13).
- **The deal seed is test-only.** `TEST_SEED_ENABLED` is set only by `wrangler dev --var` in local
  scripts and by the Vitest bindings, never in `wrangler.jsonc`.
- **Nothing deploys until the owner finishes the Cloudflare setup.** Every merge to `main` must
  keep the live step 1 site working.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: protect the live site, add the Worker toolchain, and split the test projects.

- [X] T001 In `.github/workflows/ci.yml`, change the `deploy` job condition to also require `vars.API_ENABLED == 'true'`. Merges then stop redeploying Pages, and the live site stays on step 1 until the API exists (plan, "Sequencing constraints", item 2). This must land before any other step 2 code reaches `main`.
- [X] T002 Add the exact versions checked in research.md as dev dependencies in `package.json`: `wrangler@4.177.0`, `@cloudflare/vitest-plugin@1.13.2` and `@cloudflare/workers-types`. Then run `npm install` and commit `package-lock.json`.
- [X] T003 [P] Create `wrangler.jsonc` with:
  - `name: "ntwic-api"`, `main: "server/index.ts"`, and `compatibility_date` set to the current date;
  - a D1 binding `DB` for database `ntwic`, with a placeholder `database_id` of all zeros (the owner fills it in at T082) and `migrations_dir: "migrations"`;
  - **no** `vars`.
- [X] T004 [P] Create `tsconfig.server.json` for `server/**/*.ts` and `tests/worker/**/*.ts`, with `@cloudflare/workers-types` and the same strict, erasable-only options as `tsconfig.json`. Make `npm run build` type-check it too (`tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.server.json`).
- [X] T005 Create `vitest.config.ts` with two projects:
  - **`unit`**: Node environment, `tests/unit/**/*.test.ts`.
  - **`worker`**: `@cloudflare/vitest-plugin`'s `cloudflareTest` with `wrangler: { configPath: './wrangler.jsonc' }`, `tests/worker/**/*.test.ts`, and setup file `tests/worker/apply-migrations.ts`. Its Miniflare bindings set `TEST_MIGRATIONS` (from `readD1Migrations('migrations')`) and `TEST_SEED_ENABLED: "1"`.

  Remove the `test` block from `vite.config.ts`. Write the setup file following the research.md probe.
- [X] T006 [P] Add `exports/`, `.wrangler/` and `.dev.vars` to `.gitignore`.
- [X] T007 Add these scripts to `package.json`:
  - `test` runs the unit project only.
  - `test:worker` runs the worker project, with a pre-hook that builds the fixture catalog.
  - `dev:api` builds the fixture catalog, applies migrations locally, then runs `wrangler dev --port 8787 --var TEST_SEED_ENABLED:1`.
  - `owner` runs `node scripts/owner.ts`.
  - `dev` sets `VITE_API_URL=http://localhost:8787`.

**Checkpoint**: `npm test` still passes all 116 step 1 unit tests, `npm run test:worker` runs (no
tests yet), and `npm run build` type-checks both configs.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: config v2, the pure scoring and progress logic, the D1 schema, the Worker shell, the
startup call and the browser's API client. No story can start until this phase is done.

### Tests (write first, must fail)

- [X] T008 [P] Write `tests/unit/config.test.ts` covering the rules in contracts/config-schema.md:
  - combo sorted and starting at 1;
  - a perfect `classic.mix` round scores **2,825** and a perfect `daily.mix` round scores **950**, both computed from config and also asserted as fixed numbers;
  - survival sequence shape and lives ≥ 1;
  - unique badge IDs, with `n` present exactly when the rule takes one;
  - every level name non-empty in `en` and `es`;
  - each `release.minPerDifficulty` ≥ the matching `classic.mix` value.
- [X] T009 [P] Write `tests/unit/scoring.test.ts` for `pointsFor` (data-model.md "Derived values"):
  - every combo boundary (1, 2, 3, 5, 6, 8, 9 and 12 in a row) at each difficulty;
  - a wrong answer scores 0 and resets the combo;
  - whole-number rounding.
- [X] T010 [P] Write `tests/unit/progress.test.ts`:
  - `xpFor` rounds down;
  - `levelFor` at 0, 99, 100, 299, 300 and 4,500 XP, and past level 10, where the name stays level 10's and the number keeps counting;
  - `xpIntoLevel` and `xpForNext` values;
  - the personal-best comparison, where an equal score is not a new best and the first round sets the best.
- [X] T011 [P] Write `tests/unit/day.test.ts` for `easternDay(isoUtc)`:
  - midnight boundaries on both sides;
  - the morning daylight saving starts (2026-03-08) and the morning it ends (2026-11-01);
  - a UTC date that differs from the Eastern date.
- [X] T012 [P] Update `tests/unit/release-check.test.ts` per contracts/release-check.md:
  - RC-02 is checked per difficulty, and its message names the difficulty and the shortfall;
  - RC-10 no longer exists;
  - RC-12 fails when a combo change alters the 2,825 total;
  - `--fixture` downgrades only RC-02 to a warning labeled "fixture only", and changes nothing else.
- [X] T013 [P] Write `tests/unit/imports.test.ts`. It scans `src/ui/`, `src/api/`, `src/storage/` and `src/main.tsx`, and fails on any import of `generated/catalog.json` or `server/`.
- [X] T014 [P] Write `tests/worker/session.test.ts` against contracts/api.md:
  - `POST /v1/session` with no `deviceId` creates a device and returns `deviceId`, `me` and `current: {}`;
  - a known `deviceId` returns the same device;
  - an unknown `deviceId` gets a new device;
  - `GET /v1/health` returns the catalog count and config version;
  - CORS: the allowed origin gets `Access-Control-Allow-Origin`, and any other origin gets none;
  - a body over 2 KB gets 413;
  - every route except `/v1/session` and `/v1/health` returns 401 `unknown-device` without a valid ID;
  - a `text/plain` POST works.
- [X] T015 [P] Write `tests/unit/api-client.test.ts` with an injected fake `fetch` and fake timers:
  - requests are `POST`s with `Content-Type: text/plain;charset=UTF-8` and no custom headers;
  - an 8 s timeout;
  - backoff of 1, 2, 4 and 8 s, then every 10 s;
  - status changes are reported (offline, back);
  - 503 `daily-limit` and 429 are not retried;
  - 401 triggers a new session;
  - `deviceId` is never put in a URL.

### Implementation

- [X] T016 Update `config/game.yaml` to version 2 per contracts/config-schema.md: `scoring`, `combo`, `xp`, `levels` (the [Proposed] names), `survival`, `daily`, `dayTimeZone`, `limits` and `badges`. Replace `release.minApproved` with `release.minPerDifficulty: { easy: 4, medium: 4, hard: 2 }`. These are temporary values that the current 20-movie catalog passes; T079 raises them to 12/14/14.
- [X] T017 Extend the zod schema in `src/catalog/schema.ts` and the `GameConfig` type in `src/game/types.ts` for config v2 (contracts/config-schema.md). Add an `RC-12` issue code.
- [X] T018 Update `src/catalog/release-check.ts`:
  - RC-02 checked per difficulty against `release.minPerDifficulty`;
  - RC-10 removed;
  - RC-12 runs the config rules from T008, including the 2,825 and 950 checks;
  - a `fixture` option that downgrades only RC-02.

  Update `scripts/build-catalog.ts` to accept `--fixture` and to write `src/generated/config.json` as well as `catalog.json`. Change `catalog:fixture` in `package.json` to pass `--fixture`. Depends on T017.
- [X] T019 [P] Implement `src/game/scoring.ts` with `pointsFor(difficulty, comboAfter, config)` and `nextCombo(combo, correct)`.
- [X] T020 [P] Implement `src/game/progress.ts` with `xpFor`, `levelFor` (returning `LevelView` from contracts/api.md) and `isNewBest(previous, score)`.
- [X] T021 [P] Implement `server/day.ts` with `easternDay(isoUtc, timeZone)`, using `Intl.DateTimeFormat('en-CA', { timeZone })` (research R9).
- [X] T022 Create `migrations/0001_step2.sql` with every table and constraint in data-model.md:
  - data-model.md Device.id (PK), Device.created_at and Device.last_seen_at;
  - data-model.md Round.id, Round.device_id (indexed FK), Round.mode (`CHECK IN ('classic','survival')`), Round.start_lang (`CHECK IN ('en','es')`), Round.status (`CHECK IN ('active','finished','completed','abandoned')`), Round.config_version, Round.lives_left (NULL for Classic), Round.next_idx, Round.score, Round.combo, Round.correct, Round.xp_awarded (NULL until the round ends), Round.started_at, Round.ended_at and Round.day. Add a partial unique index allowing one `active` round per `device_id`.
  - data-model.md RoundQuestion.round_id and RoundQuestion.idx (composite PK), RoundQuestion.movie_id, RoundQuestion.difficulty, RoundQuestion.choices_json, RoundQuestion.titles_json and RoundQuestion.shown_at (nullable until first sent);
  - data-model.md Answer.round_id and Answer.idx (composite PK), Answer.choice (`CHECK BETWEEN 0 AND 3`), Answer.correct (`CHECK IN (0,1)`), Answer.picked_types, Answer.points, Answer.combo_after, Answer.answered_at and Answer.ms;
  - data-model.md Progress.device_id (PK), Progress.xp, Progress.best_classic and Progress.best_survival (both nullable), Progress.rounds_finished, Progress.spain_rejected, Progress.literal_picked, Progress.langs_finished and Progress.last_day (nullable);
  - data-model.md MovieCorrect (PK `device_id, movie_id`);
  - data-model.md PlayDay (PK `device_id, day, mode`, with a `rounds` counter);
  - data-model.md BadgeAward.device_id and BadgeAward.badge_id (composite PK), BadgeAward.round_id (nullable), BadgeAward.awarded_at and BadgeAward.announced (`CHECK IN (0,1)`, default 0);
  - data-model.md Report.id (PK), Report.device_id and Report.movie_id (`UNIQUE` pair), Report.start_lang, Report.created_at, Report.status (`CHECK IN ('open','confirmed','dismissed')`) and Report.resolved_at (nullable).

  No column holds an IP address or anything derived from one.
- [X] T023 Implement `server/db.ts`: typed helpers over `env.DB` for each table in T022, plus a `batch()` wrapper. When D1 reports that the daily limit was exceeded, it throws a `DailyLimit` error, which T024 maps to 503 `daily-limit`.
  - The daily-limit match uses D1's documented messages (`server/limits.ts`, tested in `tests/unit/limits.test.ts`).
- [X] T024 Implement `server/index.ts`: the fetch handler with CORS per research R12 (allowed origins only; OPTIONS answered but never needed), the 2 KB body cap (413), JSON parsing of `text/plain` bodies, the 7-route switch from contracts/api.md, the error codes from contracts/api.md "Errors", and `GET /v1/health`. Import `src/generated/catalog.json` and `config.json` here only. Depends on T023.
- [X] T025 Implement `server/routes/session.ts`:
  - create a device when `deviceId` is missing or unknown (data-model.md Device.id from `crypto.randomUUID()`), creating its Progress row in the same batch;
  - update `last_seen_at`;
  - return `{deviceId, me, current}`, with `me.level` from `levelFor` and `me.best` filled. Badges stay empty until US3, and `current` stays `{}` until US1.

  Depends on T020 and T024. T014 should now pass.
- [X] T026 [P] Implement `src/api/client.ts` (simple-request POSTs, timeout, backoff, error mapping to `net.*` keys, status events) and `src/api/device.ts` (`ntwic.v1.device` in `localStorage` with an in-memory fallback). Read the base URL from `import.meta.env.VITE_API_URL`. T015 should now pass.
- [X] T027 [P] Update `src/storage/device.ts` and `tests/unit/device.test.ts`:
  - keep `ntwic.v1.language`;
  - add `ntwic.v1.mode` (`classic` | `survival`, default `classic`);
  - remove `loadSeen` and `markShown`;
  - delete the old `ntwic.v1.seen` key on first load.
- [X] T028 [P] Add the "Connection" keys and the new `about.body` from contracts/locale-keys.md to `src/i18n/en.ts` and `src/i18n/es.ts`. Then implement `src/ui/ConnectionBanner.tsx`: a single `role="status"` region, driven by the client's status events.
  - Done with T040's keys and, early, every `badge.<id>.name`/`.condition`, because RC-12 (T018) needs them to pass.

**Checkpoint**: `npm test` and `npm run test:worker` pass, and `npm run dev:api` serves
`/v1/health` and `/v1/session` locally.

---

## Phase 3: User Story 1, Classic rounds earn points, XP and levels (Priority: P1) 🎯 MVP

**Goal**: a server-dealt Classic round with points, combo, XP, level and personal best, kept across
visits on the same device.

**Independent Test**: on a fresh device, play two Classic rounds, close the browser, reopen it,
and confirm the score, XP, level and best match PRD section 5.

### Tests for User Story 1 (write first, must fail)

- [X] T029 [P] [US1] Write `tests/worker/classic.test.ts`:
  - `POST /v1/rounds` returns a `QuestionView` with `total: 10` and deals 4 easy, 4 medium and 2 hard, easy to hard;
  - answer then next through 10 questions; a seeded all-correct round ends with `score` 2,825 and `xp` 282;
  - a repeated answer returns the same `RevealView` and stores one Answer row;
  - a wrong `idx` gets 409 `stale`;
  - another device's round gets 404;
  - starting a new round marks the old one `abandoned` and awards nothing (data-model.md Round.status);
  - `POST /v1/session` mid-round returns `current.question` with the same choices, and after an answer returns `current.reveal`;
  - Progress.xp, Progress.best_classic and Progress.rounds_finished update once per finished round;
  - `limits.roundsPerDevicePerDay` + 1 rounds get 429;
  - freshness: a second round on the same device repeats no movie from the first, on the fixture where that's possible;
  - an abandoned Classic round marks as seen only the questions actually shown (data-model.md RoundQuestion.shown_at stays NULL for the rest);
  - a reveal still works after the movie is removed from the catalog mid-round, because it reads data-model.md RoundQuestion.titles_json.
- [X] T030 [P] [US1] Write `tests/worker/no-leak.test.ts`, the constitution gate. Every pre-lock response (`/v1/rounds`, `/v1/rounds/next` and `/v1/session`'s `current.question`) must:
  - have exactly the `QuestionView` keys;
  - have `choicesLang` equal to the answer language, for both starting languages, including a fixture movie whose Spain choice is shown;
  - contain no `es-ES`, `movieId`, `correct`, `types`, `titles` or `difficulty`, checked by recursive key and value scan.

  After the lock, `RevealView` must carry `es-ES` on Spain's title.
- [X] T031 [P] [US1] Update `tests/unit/deal.test.ts`: freshness now comes from a `lastShown` map supplied by the caller, built from data-model.md RoundQuestion.shown_at. All existing step 1 deal cases still pass.
- [X] T032 [P] [US1] Rewrite `tests/e2e/round.spec.ts` against the local API:
  - a keyboard-only Classic round in each language;
  - the status bar shows score and combo;
  - the reveal shows points, and the combo once it is above ×1;
  - results show points, right count, XP, level progress and "new personal best" on the first round;
  - after a reload, the level line on the start screen matches.
- [X] T033 [P] [US1] Write `tests/e2e/resume.spec.ts`:
  - a reload mid-question shows the same question and choices;
  - a reload after answering shows the reveal;
  - a reload can't change an answer.
- [X] T034 [P] [US1] Write `tests/e2e/offline.spec.ts`. Using Playwright's `context.setOffline(true)` after picking a choice:
  - the banner shows `net.offline`;
  - the question stays;
  - going back online shows the reveal and `net.back`;
  - the server holds exactly one Answer, checked through `/v1/session`.
- [X] T035 [P] [US1] Update `tests/e2e/leak.spec.ts` and `scripts/check-size.ts`:
  - `dist/` contains no original or Mexican title from `src/generated/catalog.json` (real catalog build);
  - in an end-to-end round, no network response before a lock contains that question's answer text marked correct, or any `es-ES`.
- [X] T036 [P] [US1] Update `tests/e2e/accessibility.spec.ts`:
  - axe on start, question, reveal and results;
  - `lang` on every prompt and choice;
  - before the lock, all choices carry the same `lang`;
  - the results progress bar has `aria-valuetext`.

### Implementation for User Story 1

- [X] T037 [US1] Change `src/game/deal.ts` to take a `lastShown: Record<movieId, iso>` built by the server from data-model.md RoundQuestion.shown_at, so freshness is per device across both modes. Delete `src/game/round.ts` and `tests/unit/round.test.ts`. Round state now lives on the server.
- [X] T038 [US1] Implement `server/views.ts`, the no-leak boundary:
  - `toQuestionView(question, round)` sends only the keys in contracts/api.md, with one `choicesLang`;
  - `toRevealView(question, answer, round)` adds each choice's real tag, the types and the titles, read from data-model.md RoundQuestion.titles_json and RoundQuestion.choices_json, never from the current catalog;
  - `toResults(round, progressBefore, progressAfter)` builds the results.

  This is the only file allowed to build responses.
- [X] T039 [US1] Implement the Classic flow in `server/routes/rounds.ts`:
  - **start**: abandon any data-model.md Round.status `active` round; check `limits.roundsPerDevicePerDay`; deal 10 with `dealRound` using the device's `lastShown`; insert Round and 10 RoundQuestion rows in one batch, each with data-model.md RoundQuestion.titles_json; set RoundQuestion.shown_at on question 0 only, and Round.next_idx to 0.
  - **answer**: `INSERT … ON CONFLICT DO NOTHING` into Answer (data-model.md Answer.round_id/Answer.idx); on conflict, return the stored reveal. Use `pointsFor` and `nextCombo` to update Round.score, Round.combo and Round.correct in the same batch.
  - **next**: advance Round.next_idx, set that question's `shown_at`, and return the next `QuestionView`. After question 10, end the round in one batch: Round.status `finished`, Round.xp_awarded, Round.ended_at, Round.day via `easternDay`; Progress.xp, Progress.best_classic and Progress.rounds_finished; PlayDay. Then return `Results`.
  - Honor `seed` only when `env.TEST_SEED_ENABLED === "1"`.
  - `current` also resumes `results` once, for a round that ended in the last 10 minutes (data-model.md Round.results_seen). The browser skips results it already displayed (`ntwic.v1.resultsShown`). Ending a round is guarded so two `next` calls count it once, including PlayDay.

  Fill `current` in `server/routes/session.ts`. Depends on T037 and T038.
- [X] T040 [P] [US1] Add the US1 keys from contracts/locale-keys.md to `src/i18n/en.ts` and `src/i18n/es.ts`: `hud.*` (no lives), `reveal.points`, `reveal.noPoints`, `results.*` (no badge or completed keys), `start.level` and `results.change`. Remove `results.changeLanguage`, `reveal.reportText` and `reveal.reportCopied` only in T068. Level names come from `src/generated/config.json`.
- [X] T041 [P] [US1] Implement `src/ui/StatusBar.tsx` per contracts/ui-screens.md, "Question screen": progress, score, and a combo shown only above ×1. Lives come in US2.
- [X] T042 [P] [US1] Update `src/ui/QuestionScreen.tsx` to render a `QuestionView`:
  - every choice button gets `lang={choicesLang}`;
  - all choices disable on the first input;
  - `aria-busy` is set on the group while the answer is sent.
- [X] T043 [P] [US1] Update `src/ui/RevealCard.tsx` to render a `RevealView`: the result line, `reveal.points` or `reveal.noPoints`, the combo after this answer (`hud.combo`, shown only above ×1), the per-choice ✓/✗ marks with real tags, and the source labels. Keep the step 1 report button until T068.
- [X] T044 [P] [US1] Update `src/ui/ResultsScreen.tsx` to render `Results` per contracts/ui-screens.md, "Results screen": an `h1` with the points, the right count, XP, the level progress bar with `aria-valuetext`, the level-up line and the personal-best line. The buttons are Play again and `results.change`.
- [X] T045 [US1] Rewrite `src/ui/App.tsx`:
  - call `POST /v1/session` on load and resume `current`;
  - drive the screens from server responses;
  - mount `ConnectionBanner`;
  - `StartScreen` shows the level line (contracts/ui-screens.md, "Start screen", without the mode picker yet).
  - Play waits for the startup call, and a late startup reply never replaces a round already begun (covered by `tests/e2e/resume.spec.ts`).

  Remove all imports of `catalog.json` and of the old local round. Depends on T026 and T041 to T044.
- [X] T046 [US1] Update `playwright.config.ts`. Its `webServer` becomes an array:
  - `npm run dev:api` on port 8787, with fresh local D1 state per run (`--persist-to .wrangler/e2e`, wiped first);
  - `npm run build:fixture` with `VITE_API_URL=http://localhost:8787`, then `vite preview`.

  Update `tests/e2e/helpers.ts` to seed rounds through the API body instead of `?seed`. Done: `?seed=N` is forwarded in the `/v1/rounds` body, honored only under `TEST_SEED_ENABLED`.

  Notes: added `npm run e2e:api` (fresh `.wrangler/e2e` state) and `npm run build:e2e`. `RevealView` gained `total` and `prompt` (contracts/api.md updated) so a reload on the reveal can redraw the question.

**Checkpoint**: US1 tests pass. A Classic round on `npm run dev` scores, levels up and survives a
reload.

---

## Phase 4: User Story 2, Play Survival (Priority: P1)

**Goal**: Survival with 3 lives, 5 easy, then 10 medium, then hard, no repeats, and its own
personal best.

**Independent Test**: start a run, miss three at different points, and confirm the run ends on the
third miss with the right count, score and best.

### Tests for User Story 2 (write first, must fail)

- [X] T047 [P] [US2] Write `tests/unit/survival.test.ts` for `src/game/survival.ts`:
  - `difficultyAt(position, config)` follows `survival.sequence`, with the last entry repeating;
  - `nextMovie(...)` never repeats a movie in a run, borrows using `classic.borrowOrder` when a difficulty runs out, and returns `null` when no unused movie is left.
- [X] T048 [P] [US2] Write `tests/worker/survival.test.ts`:
  - lives start at `survival.lives` and drop by one per miss (data-model.md Round.lives_left);
  - the third miss ends the run as `finished`, with `roundOver: true` on that reveal;
  - a seeded run that answers everything right on the 15-movie fixture ends as `completed`, with `results.completed`, after all 15;
  - Progress.best_survival updates;
  - `total` is `null`;
  - the no-leak checks from T030 hold for Survival questions.
- [X] T049 [P] [US2] Write `tests/e2e/survival.spec.ts`:
  - choose Survival with the keyboard;
  - the lives text and ♥ symbols show;
  - a wrong answer shows `reveal.lifeLost`;
  - three misses lead to results;
  - the mode is remembered on reload.

### Implementation for User Story 2

- [X] T050 [US2] Implement `src/game/survival.ts` (T047 should pass).
- [X] T051 [US2] Add the Survival flow to `server/routes/rounds.ts`:
  - **start**: data-model.md Round.mode `survival`, Round.lives_left = `survival.lives`; deal only question 0.
  - **answer**: a miss decrements Round.lives_left; at 0 the reveal has `roundOver: true`.
  - **next**: deal the next question with `nextMovie`, or end the run as `finished` (no lives) or `completed` (no movie left). End-of-round updates use Progress.best_survival.

  Depends on T050.
- [X] T052 [P] [US2] Add the US2 keys from contracts/locale-keys.md to both locale files: `start.chooseMode`, `mode.*`, `hud.lives`, `hud.livesSymbols`, `question.progressSurvival`, `reveal.lifeLost` and `results.completed`.
- [X] T053 [US2] Update `src/ui/StartScreen.tsx` with the mode radio group per contracts/ui-screens.md: preselected from `ntwic.v1.mode`, and saved on Play.
- [X] T054 [US2] Add the Survival pieces to `src/ui/StatusBar.tsx`, `src/ui/RevealCard.tsx` and `src/ui/ResultsScreen.tsx`:
  - lives as text plus `aria-hidden` ♥ symbols;
  - `question.progressSurvival`;
  - `reveal.lifeLost`;
  - `results.completed`.

**Checkpoint**: US1 and US2 tests pass. Both modes play end to end locally.

---

## Phase 5: User Story 3, Earn badges (Priority: P2)

**Goal**: 15 badges awarded once per device, announced on the results screen or at the next visit,
and listed on a progress screen.

**Independent Test**: on a fresh device, finish one Classic round in English and one in Spanish,
and see *Función de estreno*, then *Doble función*, on results and on the progress screen.

### Tests for User Story 3 (write first, must fail)

- [X] T055 [P] [US3] Write `tests/unit/badges.test.ts` with one "earns it" and one "just misses" case for each of the 14 round-evaluated rules in the contracts/config-schema.md "Badges" table. That includes the Home Alone case, where a choice that is both literal and Spain counts once as literal, and *El regreso* across a daylight saving change. Thresholds are read from config.
- [X] T056 [P] [US3] Write `tests/worker/badges.test.ts`:
  - a badge is awarded once (data-model.md BadgeAward PK);
  - counters update in the round-end batch (data-model.md Progress.spain_rejected, Progress.literal_picked, Progress.langs_finished, Progress.last_day, MovieCorrect and PlayDay.rounds);
  - abandoned rounds change nothing;
  - `Results.newBadges` lists new IDs only;
  - `me.badges` lists all 15 in config order with `progress` counts;
  - `me.unannounced` lists awards with BadgeAward.announced = 0 and no round, and `POST /v1/me/announced` clears them.
- [X] T057 [P] [US3] Extend `tests/unit/i18n.test.ts`: every `config.badges[].id` has `badge.<id>.name` and `badge.<id>.condition` in both locales, and every `levels.names` entry has non-empty `en` and `es`.
- [X] T058 [P] [US3] Write `tests/e2e/progress.spec.ts`:
  - *Función de estreno* appears on the first results screen;
  - the progress screen lists 15 badges, with earned ones marked by ✓ and text;
  - counts appear (for example "1 of 25" for *No soy de Madrid*);
  - Back returns to the previous screen;
  - axe is clean.

### Implementation for User Story 3

- [X] T059 [US3] Implement `src/game/badges.ts` with `badgesEarned(before, round, after, config)` for the 14 round rules and the `progress` counts used by `me.badges` (T055 should pass).
- [X] T060 [US3] Extend the round-end batch in `server/routes/rounds.ts`:
  - update data-model.md Progress.spain_rejected (a Spain choice was shown and not picked) and Progress.literal_picked (picked types include `literal`), counting per answer;
  - update Progress.langs_finished and Progress.last_day;
  - insert MovieCorrect with `ON CONFLICT DO NOTHING`;
  - increment PlayDay.rounds;
  - insert BadgeAward rows (`announced = 1`, since they are shown on results) with `ON CONFLICT DO NOTHING`.

  Fill `Results.newBadges`. Depends on T059.
- [X] T061 [US3] Fill `me.badges` and `me.unannounced` in `server/routes/session.ts`. Implement `server/routes/me.ts` (`POST /v1/me/announced`, setting data-model.md BadgeAward.announced = 1 for the listed IDs only).
- [X] T062 [P] [US3] Add `badge.<id>.name` and `badge.<id>.condition` for all 15 badges, plus `progress.*`, `results.newBadge`, `results.progress` and `start.progress`, from contracts/locale-keys.md to both locale files.
- [X] T063 [P] [US3] Implement `src/ui/ProgressScreen.tsx` per contracts/ui-screens.md, "Progress screen".
- [X] T064 [US3] Wire the badges into the screens:
  - `src/ui/ResultsScreen.tsx` shows the `results.newBadge` lines and the `results.progress` button;
  - `src/ui/StartScreen.tsx` gets a "Your progress" link and the unannounced-badge note, then calls `/v1/me/announced`;
  - `src/ui/App.tsx` routes to `ProgressScreen` and back.

**Checkpoint**: US1 to US3 tests pass.

---

## Phase 6: User Story 4, Report a wrong title to the owner (Priority: P3)

**Goal**: a one-tap report recorded on the server, which the owner lists and resolves with local
scripts.

**Independent Test**: report from the reveal card, then confirm the owner can list it and mark it
confirmed or dismissed.

### Tests for User Story 4 (write first, must fail)

- [X] T065 [P] [US4] Write `tests/worker/reports.test.ts`:
  - only an answered question in the device's own round can be reported;
  - the movie and language are taken from the server (data-model.md Report.movie_id, Report.start_lang);
  - a second report of the same movie by the same device returns `already-reported` (data-model.md Report UNIQUE pair);
  - data-model.md Report.status starts `open`.
- [X] T066 [P] [US4] Write `tests/worker/owner-sql.test.ts` against local D1, using the SQL builders from `scripts/owner-sql.ts`:
  - `confirm` sets data-model.md Report.status `confirmed` and Report.resolved_at, and awards `film-critic` once with BadgeAward.announced = 0 and BadgeAward.round_id NULL;
  - `dismiss` awards nothing;
  - `delete-device` leaves zero rows for that device in every table from T022;
  - `exit-test` counts distinct US Eastern days per device in the 14 days from `--since`, and honors `--exclude`;
  - IDs failing `^[A-Za-z0-9-]{6,40}$` are rejected before any SQL is built.
- [X] T067 [P] [US4] Update `tests/e2e/round.spec.ts`: the report button records a report, shows `reveal.reportSent`, and disables; a second round on the same movie shows `reveal.reportAlready`.

### Implementation for User Story 4

- [X] T068 [US4] Implement `server/routes/reports.ts` (`POST /v1/reports`). In `src/ui/RevealCard.tsx`, replace the share sheet and clipboard with the API call and the `report-status` messages. Add `reveal.reportSent` and `reveal.reportAlready`, and remove `reveal.reportText` and `reveal.reportCopied`, in both locale files.
- [X] T069 [US4] Implement `scripts/owner-sql.ts` (pure SQL and parameter builders, shared with T066) and `scripts/owner.ts` per contracts/owner-tools.md:
  - commands `reports`, `confirm`, `dismiss`, `delete-device`, `export` and `exit-test`;
  - runs `npx wrangler d1 execute ntwic --remote --json` (or `--local` with `--local`) and `wrangler d1 export ntwic --remote --output`;
  - asks for confirmation on writes unless `--yes`;
  - masks device IDs to 8 characters except in `delete-device`;
  - after `confirm`, reminds the owner to fix `catalog/movies.yaml`;
  - `export` defaults to `exports/ntwic-YYYY-MM-DD.sql` and warns that the database is unavailable while it runs.

**Checkpoint**: US1 to US4 tests pass. `npm run owner -- reports --local` lists a report made in
`npm run dev`.

---

## Phase 7: User Story 5, Install the game on a phone (Priority: P4)

**Goal**: an installable home-screen app labeled "Not Its Name", opening full screen in portrait.

**Independent Test**: on an Android phone and an iPhone, add it to the home screen, check the
label, and open it from the icon.

### Tests for User Story 5 (write first, must fail)

- [X] T070 [P] [US5] Write `tests/e2e/install.spec.ts`:
  - `index.html` links `manifest.webmanifest`, an `apple-touch-icon` and `theme-color`;
  - the manifest has `short_name` "Not Its Name", the full `name`, `display: standalone`, `orientation: portrait`, and `start_url` and `scope` both `/movie-title-game/`;
  - every icon URL in the manifest returns 200 with the declared size.

### Implementation for User Story 5

- [X] T071 [US5] Write `scripts/make-icons.ts`. It renders the existing "¿?" SVG mark with Playwright at 192, 512, maskable 512 (with safe-zone padding) and 180, writes the results to `public/icons/`, and the PNGs are committed. Create `public/manifest.webmanifest` per research R14, and add the `<link rel="manifest">`, `apple-touch-icon` and `theme-color` tags to `index.html`.

**Checkpoint**: all story tests pass.

---

## Phase 8: Catalog growth to 40 (FR-025, FR-026)

**Purpose**: enough movies for Survival and fresh Classic rounds. **Owner-dependent.** It can start
any time, in parallel with Phases 1 to 7, and must finish before the family release.

- [X] T072 Create `specs/002-progression-survival/catalog-review.md` to log the review: start and end time per session, and each movie's decision (approve, edit or drop). Use no personal names.
- [X] T073 Draft and get owner approval for **4 new easy movies**:
  - one at a time through AskUserQuestion;
  - each needs two Mexico sources, wrong choices for both starts, `alsoValid` and notes, in the step 1 format;
  - sources that disagree mean drop or hold (constitution Principle I).

  Add each approved movie to `catalog/movies.yaml` and run `npm run catalog` after each one.
- [X] T074 Same as T073 for **6 new medium movies**.
- [X] T075 Same as T073 for **10 new hard movies**: famous movies with far-off Mexican titles, or lesser-known ones.
- [X] T076 Record the total review time in `specs/002-progression-survival/catalog-review.md` (SC-009) and in the PRD's "Launch catalog size" row as evidence for the 150-movie decision.
- [X] T077 [P] Check the 40-movie catalog: `npm run catalog` reports `✔ 40 approved (12 easy, 14 medium, 14 hard)` or more, with 0 errors, and RC-11 warnings are reviewed with the owner.
- [X] T078 [P] Run a simulation of 500 seeded Survival runs that answer everything right, against the real catalog. Confirm that `hard-to-beat` (25 right) is reachable and that no run repeats a movie. Record the result in `specs/002-progression-survival/validation.md`.
- [X] T079 Raise `release.minPerDifficulty` in `config/game.yaml` to `{ easy: 12, medium: 14, hard: 14 }` in the same commit as, or after, T077 (plan, "Sequencing constraints", item 1). Confirm `npm run catalog` still passes and that the fixture build still passes only because of `--fixture`.

---

## Phase 9: Polish, deploy and exit test

**Purpose**: CI for the Worker, owner approvals, the Cloudflare setup, the first deploy, manual
checks and the exit test.

- [X] T080 Update `.github/workflows/ci.yml` per research R16:
  - **`verify`**: gitleaks, `npm test`, `npm run test:worker`, the real-catalog `npm run catalog`, `build:fixture`, size, and e2e (Playwright starts `wrangler dev` itself). Add a step that runs `npx wrangler deploy --dry-run --outdir .wrangler/dry` and fails if the output lists `TEST_SEED_ENABLED`.
  - **`deploy-api`**: needs `verify`; runs only on push to `main` with `vars.API_ENABLED == 'true'`. It runs `npm run catalog`, then `npx wrangler d1 migrations apply ntwic --remote`, then `npx wrangler deploy`, with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from secrets, then smoke-tests `GET ${vars.API_URL}/v1/health`.
  - **`deploy-pages`**: needs `deploy-api`; builds with `VITE_API_URL=${{ vars.API_URL }}`, runs size, then uploads and deploys Pages. It requires `vars.PAGES_ENABLED` and `vars.API_ENABLED`.
- [X] T081 Owner approval of every [Proposed] value:
  - level names 2 to 9 in `config/game.yaml`;
  - English badge names and both languages' conditions;
  - all new interface strings in `src/i18n/en.ts` and `src/i18n/es.ts`.

  Walk the owner through them in groups with AskUserQuestion, apply the edits, and update contracts/locale-keys.md and contracts/config-schema.md to match. Mark the header comments in the locale files as owner-confirmed with the date.
- [X] T082 **Owner task**: complete the Cloudflare setup in quickstart.md §1:
  - create the account;
  - run `npx wrangler login`;
  - run `npx wrangler d1 create ntwic` and put the database ID into `wrangler.jsonc` (a commit);
  - create the API token;
  - add the GitHub secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`;
  - add the variables `API_URL` and, last, `API_ENABLED=true`.

  Claude can do the commit and the `gh` variable and secret commands only with the owner's confirmation.
- [X] T083 [P] Update `README.md`: the step 2 architecture (Pages and Worker), `npm run dev:api`, `test:worker`, the `owner` commands, the Cloudflare setup pointer, and the privacy note matching `about.body`.
- [X] T084 First deploy: confirm with the owner, then push. Watch `verify`, `deploy-api` and `deploy-pages`, then confirm:
  - `/v1/health` reports 40 or more movies and config 2;
  - the live JS contains no catalog title;
  - a Classic round plays on the live site.
- [ ] T085 Run the manual checks in quickstart.md §4 (rows 3 to 9) with the owner, and record each result in `specs/002-progression-survival/validation.md`. Row 3 is SC-004: a fresh profile on 4G, two API requests, no preflight, first question in under 3 s.
- [X] T086 [P] Create `specs/002-progression-survival/playtest-results.md` for the exit test: the steps from quickstart.md §5, a per-player table (P1 to P5, devices matched, days played) and the SC-001 verdict line.
- [X] T087 *(ended early by the owner on 2026-12-31, day 4 of 14; see `playtest-results.md`)* **Owner task**: send the link to the 5 family members without prompting them. After 14 days, run `npm run owner -- exit-test --since <date> --exclude <own devices>`, fill in `playtest-results.md`, and decide go or no-go for step 3 against SC-001 and SC-008.

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies. **T001 goes first**, before any other step 2 code reaches `main`.
- **Foundational (Phase 2)**: depends on Setup, and blocks every story.
- **US1 (Phase 3)**: depends on Foundational.
- **US2 (Phase 4)**: depends on US1. It extends `server/routes/rounds.ts`, `StatusBar`, `RevealCard` and `ResultsScreen`.
- **US3 (Phase 5)**: depends on US1 for the round-end batch. It can run alongside US2 if the two coordinate on `rounds.ts`; doing it after US2 is safer.
- **US4 (Phase 6)**: depends on US1 (the reveal card and answered questions). Its owner SQL needs T022 only.
- **US5 (Phase 7)**: depends on Setup only.
- **Catalog growth (Phase 8)**: T072 to T076 can start right away, in parallel with all code. T079 needs T077.
- **Polish (Phase 9)**: T080 needs US1 to US5. T081 can start once the locale keys exist (T040, T052, T062). T082 is the owner's and can happen any time. T084 needs T079, T080, T081 and T082. T085 needs T084. T087 needs T085 and T086.

### User Story Dependencies

- **US1 (P1)**: the base for every other story.
- **US2 (P1)**: builds on US1's round flow.
- **US3 (P2)**: builds on US1's round-end batch and uses US2's Survival data for three badges.
- **US4 (P3)**: independent of US2 and US3.
- **US5 (P4)**: fully independent.

### Within Each Story

Tests first, confirmed failing. Then pure logic in `src/game/`. Then server routes and views. Then
locale keys. Then UI components. Then wiring in `App.tsx`. Then confirm the tests pass.

### Parallel Opportunities

- **Setup**: T003, T004 and T006 together after T002.
- **Foundational**:
  - tests T008 to T015 together;
  - then T019, T020, T021, T026, T027 and T028 together, alongside T016 → T017 → T018 and T022 → T023 → T024 → T025.
- **US1**: tests T029 to T036 together. Then T040 to T044 together after T038. T045 last.
- **Across stories**: US5 (T070, T071) and catalog growth (T072 to T076) can run any time alongside the code.

---

## Parallel Example: User Story 1

```bash
# Tests first, together:
Task: "Write tests/worker/classic.test.ts (T029)"
Task: "Write tests/worker/no-leak.test.ts (T030)"
Task: "Write tests/e2e/round.spec.ts (T032)"
Task: "Write tests/e2e/offline.spec.ts (T034)"

# After T038 (server/views.ts), the screens together:
Task: "Implement src/ui/StatusBar.tsx (T041)"
Task: "Update src/ui/QuestionScreen.tsx (T042)"
Task: "Update src/ui/RevealCard.tsx (T043)"
Task: "Update src/ui/ResultsScreen.tsx (T044)"
```

---

## Implementation Strategy

### MVP first (US1 on the fixture, locally)

1. T001 to protect the live site, then the rest of Phase 1 and Phase 2.
2. Phase 3 (US1). **Stop and validate**: on `npm run dev:api` plus `npm run dev`, play Classic
   rounds that score, level up, survive a reload and survive a dropped connection.
3. That is the loop, testable locally on 15 fixture movies while the owner reviews new movies.

### Incremental delivery

1. US1, then US2 (Survival), then US3 (badges). Each is pushed to `main` with tests passing. Nothing
   deploys, because of T001.
2. US4 (reports and owner scripts) and US5 (install).
3. Catalog growth finishes (T079), the owner approves the names (T081), and Cloudflare is set up
   (T082).
4. First deploy (T084), manual checks (T085), then the exit test (T087).

### Owner-dependent tasks

- **T073 to T076**: reviewing the new movies.
- **T081**: approving the names and text.
- **T082**: the Cloudflare setup.
- **T084**: approving the first deploy.
- **T085**: the manual checks on real phones.
- **T087**: the exit test.

Everything else can be done by an implementer working only from this folder's design documents.

---

## Notes

- [P] = different files, no dependencies on incomplete tasks.
- Commit after each task or logical group. Push only with the owner's approval; once T082 is done,
  every push to `main` deploys.
- Stop at any checkpoint to validate a story on its own.
