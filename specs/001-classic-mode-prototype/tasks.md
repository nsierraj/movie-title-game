---

description: "Task list for the Classic Mode Prototype (build step 1)"
---

# Tasks: Classic Mode Prototype (Build Step 1)

**Input**: Design documents from `specs/001-classic-mode-prototype/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The spec requires an automated release check (FR-014), and the constitution
requires the choice-rule, locale-completeness and config-driven tests before merge. Within each
phase, write the test tasks first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story, in priority order: US1 (P1), US3 (P1),
US2 (P2), US4 (P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1 to US4)
- Paths are relative to the repository root. The layout is in plan.md, "Source Code".

## Ground rules for every task

- Code is TypeScript with explicit `.ts`/`.tsx` import extensions and only type syntax that can be
  erased (no `enum`, no parameter properties), so Node 26 can run `scripts/` directly (research.md
  R3).
- Pure game logic in `src/game/` never touches the DOM or `localStorage`. All randomness comes
  from an injected random generator (`src/game/random.ts`).
- Interface text exists only in `src/i18n/`: American English (`en-US`) and Mexican Spanish
  (`es-MX`, tú). No strings are hard-coded in components.
- Tests read their expected values from `config/game.yaml`, not from literal numbers (constitution
  Principle V).
- `zod` and `yaml` are build-time only and must never be imported from `src/ui/`, `src/game/`,
  `src/storage/` or `src/main.tsx`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and tooling

- [X] T001 Create `package.json` (private, `"type": "module"`, `"engines": {"node": ">=26"}`). Pin the dev dependencies to the versions in plan.md Technical Context: vite 8, @preact/preset-vite, preact 11, typescript 7, vitest 5, @playwright/test, @axe-core/playwright, yaml, zod. Add scripts:
  - `catalog`: `node scripts/build-catalog.ts` (real catalog, strict, no fallback)
  - `catalog:fixture`: `node scripts/build-catalog.ts --catalog tests/fixtures/catalog.yaml`
  - `catalog:import`: `node scripts/import-starter-catalog.ts`
  - `predev` and `pretest`: `npm run catalog:fixture`
  - `prebuild`: `npm run catalog`
  - `dev`: `vite`
  - `test`: `vitest run`
  - `build`: `tsc --noEmit && vite build`
  - `build:fixture`: `npm run catalog:fixture && tsc --noEmit && vite build` (no pre-hook, so the fixture catalog is used)
  - `preview`: `vite preview`
  - `test:e2e`: `playwright test`
  - `size`: `node scripts/check-size.ts`

  Then run `npm install` to create `package-lock.json`.
- [X] T002 [P] Create `tsconfig.json`. Set `strict`, `target` ES2022, `module` ESNext, `moduleResolution` bundler, `jsx` react-jsx, `jsxImportSource` preact, `noEmit`, `allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `resolveJsonModule` and `skipLibCheck`. Include `src`, `scripts` and `tests`.
- [X] T003 [P] Create `vite.config.ts` with `base: '/movie-title-game/'` and the Preact preset. Add a `test` block for Vitest: include `tests/unit/**/*.test.ts`, environment node.
- [X] T004 [P] Append `node_modules/`, `dist/`, `src/generated/`, `test-results/` and `playwright-report/` to the repository root `.gitignore`.
- [X] T005 [P] Create `index.html` with `<html lang="en-US">`, a mobile viewport meta tag, `<title>That's Not What It's Called</title>`, `<div id="app">` and a module script pointing to `/src/main.tsx`. Load no web fonts or images (research.md R10).
- [X] T006 [P] Create `playwright.config.ts` with two projects: desktop Chromium and mobile WebKit in portrait, using the `iPhone 13` device. The `webServer` runs `npm run build:fixture && npx vite preview`; `baseURL` includes `/movie-title-game/`. Tests live in `tests/e2e/`.
- [X] T007 [P] Create the test fixture `tests/fixtures/catalog.yaml` following contracts/catalog-schema.md. Add 15 `approved` records (6 easy, 5 medium, 4 hard; only 5 medium starter movies remain after the exclusions), chosen from `starter-catalog-20-movies.md` but **excluding** Some Like It Hot, Brokeback Mountain and Cruel Intentions. Every approved record must pass RC-01 to RC-09. Add those three as the non-approved records for the leak test: Some Like It Hot and Brokeback Mountain as `draft`, and Cruel Intentions as `dropped`. The fixture must include these cases:
  - Home Alone (literal option equals Spain's title);
  - Pulp Fiction (`titles.spain: null`);
  - Eternal Sunshine (`pinned: [literal, invented]`);
  - The Fast and the Furious (`alsoValid.es: [Rápidos y furiosos]`).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, schemas, config, shared choice logic, catalog build, locale files and the app shell. Every story depends on these.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Tests (write first, must fail)

- [X] T008 [P] Write `tests/unit/normalize.test.ts`. Accents, case, `¿?¡!`, other punctuation and repeated whitespace are all ignored. Articles are kept: *La cruda* ≠ *Cruda*. Cover the *Rápido y furioso* / *Rapido y furioso!* case (research.md R4).
- [X] T009 [P] Write `tests/unit/random.test.ts`. The same seed gives the same sequence. `shuffle` keeps every element exactly once.
- [X] T010 [P] Write `tests/unit/schema.test.ts`. A valid record passes. Each field rule in contracts/catalog-schema.md "Field rules" rejects a bad value, including a bad `id` pattern, an unknown `rating`, a non-https source URL and a repeated `pinned` type. Each rule in contracts/config-schema.md rejects a bad value: a `mix` that doesn't sum to `questionsPerRound`, a bad `borrowOrder`, `perQuestion` ≠ 4, and a bad `lengthWarning`.
- [X] T011 [P] Write `tests/unit/choices.test.ts`, covering research.md R5 with fixture records:
  - Home Alone, starting in English: *Solo en casa* appears once, with types `literal` and `spain` and `lang` `es-ES`.
  - Pulp Fiction: no Spain choice.
  - Eternal Sunshine: always includes the literal and invented choices.
  - A wrong choice equal to the correct answer gives error RC-04.
  - A wrong choice matching `alsoValid` gives error RC-05.
  - A Spain option set while `titles.spain` is null gives error RC-06.
  - Fewer than 3 options gives error RC-07.
  - A pinned type with no option gives error RC-08.
  - A length ratio outside the config bounds gives warning RC-11.
  - A record with exactly 3 wrong options after merging uses all 3.
  - Exactly 4 choices come back, exactly one with `correct: true`, and the order is deterministic for a fixed seed.
- [X] T012 [P] Write `tests/unit/i18n.test.ts`. `en` and `es` have identical key sets with no empty values. Every key listed in contracts/locale-keys.md exists. `format('results.score', {n: 7, total: 10})` gives "7 of 10 right" / "7 de 10 correctas".

### Implementation

- [X] T013 [P] Create `src/game/types.ts` with type aliases (no enums):
  - `StartLanguage = 'en' | 'es'` and `LangTag = 'en-US' | 'es-MX' | 'es-ES'`;
  - `Difficulty`, `SourceType`, `Rating` and `GenreKey`;
  - the record types `MovieRecord` (data-model.md MovieRecord), `PlayableMovie` (data-model.md PlayableMovie), `Choice` (data-model.md Choice.text, Choice.lang, Choice.correct, Choice.types), `Question` (data-model.md Question) and `GameConfig` (data-model.md GameConfig).
- [X] T014 [P] Implement `src/game/normalize.ts`, exporting `normalize(title)` per research.md R4 (makes T008 pass).
- [X] T015 [P] Implement `src/game/random.ts`: a seedable generator (mulberry32 or similar), `createRng(seed?)`, `shuffle(items, rng)` and `pick(items, n, rng)` (makes T009 pass).
- [X] T016 Implement `src/catalog/schema.ts` (build time only) with zod schemas for the catalog and the config (makes T010 pass):
  - `MovieRecordSchema` covers data-model.md MovieRecord.id, MovieRecord.status, MovieRecord.year, MovieRecord.genre, MovieRecord.rating, MovieRecord.difficulty, MovieRecord.titles.original, MovieRecord.titles.mexico, MovieRecord.titles.spain, MovieRecord.alsoValid.en, MovieRecord.alsoValid.es, MovieRecord.startEn, MovieRecord.startEs, MovieRecord.pinned, MovieRecord.sources, MovieRecord.notes and MovieRecord.tmdbId, as specified in contracts/catalog-schema.md.
  - `GameConfigSchema` covers data-model.md GameConfig, as specified in contracts/config-schema.md.

  Export the inferred types and check that they match `src/game/types.ts`.
- [X] T017 [P] Create `config/game.yaml`, exactly as in contracts/config-schema.md (data-model.md GameConfig).
- [X] T018 Implement `src/game/choices.ts` (depends on T013 to T015), making T011 pass. Export two functions:
  - `buildChoiceOptions(movie, start, config)` returns `{options, errors, warnings}` per research.md R5 steps 1 to 5 and 8. Issues use the RC codes in contracts/release-check.md.
  - `pickChoices(movie, start, options, rng)` returns four `Choice` objects per R5 steps 6 and 7.

  Assign data-model.md Choice.lang per its rule: `es-ES` for a choice whose types include `spain` when starting in English. Merge duplicates into data-model.md Choice.types.
- [X] T019 Implement `scripts/build-catalog.ts`, the base version (depends on T016 to T018):
  - Read `--catalog <path>` (default `catalog/movies.yaml`) and `config/game.yaml`, and validate both (RC-01).
  - Run `buildChoiceOptions` for every approved record in both languages.
  - On any error, print the errors and exit 1 without writing anything.
  - Otherwise write `src/generated/catalog.json`, containing only approved records reduced to the data-model.md PlayableMovie fields, and `src/generated/config.json`.

  There is no fallback: if the requested catalog file is missing, it prints an error and exits 1. Until T040, use `npm run catalog:fixture`, which `predev` and `pretest` already do.
- [X] T020 [P] Create `src/i18n/en.ts`, `src/i18n/es.ts` and `src/i18n/index.ts` with every key and value from contracts/locale-keys.md (makes T012 pass):
  - `es.ts` is typed `satisfies Record<keyof typeof en, string>`.
  - `index.ts` exports `t(lang, key)`, `format(lang, key, params)` for any `{name}` placeholder, and `langTag(lang)`, which maps `en` to `en-US` and `es` to `es-MX`.
- [X] T021 [P] Create `src/ui/styles.css`: system font stack; portrait-first layout that fits a 360 × 640 viewport; large tap targets (at least 44 px); visible focus outlines; right and wrong colors that meet WCAG AA contrast and always appear with ✓/✗ text (FR-019); titles that wrap (`overflow-wrap: anywhere`).
- [X] T022 Create `src/main.tsx` and `src/ui/App.tsx` (depends on T019, T020):
  - Import `src/generated/catalog.json` and `config.json`.
  - Hold the interface language in state.
  - Keep `document.documentElement.lang` in sync with `langTag()`.
  - Render a placeholder for each screen.

**Checkpoint**: `npm run catalog && npm test && npm run build` all pass on the fixture.

---

## Phase 3: User Story 1, Play a Classic round (Priority: P1) 🎯 MVP

**Goal**: a player picks English or Spanish, answers 10 questions with four choices each, sees a reveal card after every answer, and gets "N of 10 right".

**Independent Test**: with no instructions, a person can finish a 10-question round in either language and reach the results screen (spec US1).

### Tests for User Story 1 (write first, must fail)

- [X] T023 [P] [US1] Write `tests/unit/deal.test.ts`, with an empty seen history. Check that:
  - the round has `classic.questionsPerRound` questions in the `classic.mix` proportions from `config/game.yaml`;
  - questions run from easy to hard;
  - no movie repeats within a round;
  - a short difficulty borrows in `classic.borrowOrder` order (for example, only 2 hard movies approved);
  - a fixed seed gives a fixed round.
- [X] T024 [P] [US1] Write `tests/unit/round.test.ts`. Starting a round gives question 0 open. The first answer locks it, and a second answer on the same question is ignored (FR-010). `next` after the last question goes to results with the correct count. The state changes follow data-model.md Question and data-model.md Round.
- [X] T025 [P] [US1] Write `tests/e2e/round.spec.ts` on the fixture build, covering spec US1 scenarios 1 to 6 in both starting languages:
  - the prompt shows the title, year and genre label, and the four choices are in the other language;
  - a click locks the answer, and a fast double click changes nothing;
  - the reveal card shows the original, Mexican and Spain titles, or "Spain kept the original title" (Pulp Fiction), with source labels on every wrong choice;
  - the results screen shows "N of 10 right", with working "Play again" and "Change language" buttons;
  - "Report this title" on the reveal card (FR-021). Stub `navigator.share`, and check that it is called with text containing the movie ID, the starting language and the Mexican title in the interface language. With `navigator.share` removed, the text is copied to the clipboard and `reveal.reportCopied` is shown. Reporting doesn't change the round.

  Also check that reloading mid-round returns to Start and discards the round (spec edge case). Check the layout at a 360 × 640 viewport: all four choices are visible without scrolling, and the Eternal Sunshine title wraps without being cut off.
- [X] T026 [P] [US1] Write `tests/e2e/accessibility.spec.ts`:
  - a full round played only with Tab, Enter and Space (FR-017);
  - every title element has the right `lang` (`en-US`, `es-MX`, or `es-ES` for Spain's real titles, per data-model.md Choice.lang and FR-018);
  - `<html lang>` follows the interface language;
  - the reveal result is in an `aria-live="polite"` region and uses ✓/✗ text (FR-019);
  - `@axe-core/playwright` reports no violations on Start, Question, Reveal and Results;
  - no network requests happen after the initial page load during a full round, including a report (FR-020). Record them with `page.on('request')`.

### Implementation for User Story 1

- [X] T027 [US1] Implement `src/game/deal.ts`, making T023 pass: `dealRound(movies, config, lastShown, start, rng)` per research.md R6. It takes a `lastShown: Record<id, isoTime>` argument, which is empty in US1. It builds each question with `buildChoiceOptions` and `pickChoices` from `src/game/choices.ts`.
- [X] T028 [US1] Implement `src/game/round.ts`, making T024 pass. It is a pure round state machine per data-model.md Round, with `start`, `answer(index)`, `next` and `correctCount`.
- [X] T029 [P] [US1] Implement `src/ui/StartScreen.tsx` per contracts/ui-screens.md "Start". It shows the two language options, each labeled in its own language (`start.english` and `start.spanish`), Play, and an About toggle that shows `about.body`. Choosing a language switches the interface right away. In US1 the choice is held only in memory.
- [X] T030 [P] [US1] Implement `src/ui/QuestionScreen.tsx` per contracts/ui-screens.md "Question":
  - it shows progress, the prompt title with its `lang`, year, `genre.*` label, the `question.prompt` text, and four buttons, each with its own `lang`;
  - the first activation locks the question and sets `aria-disabled` on all four buttons;
  - focus goes to the prompt heading when the screen loads.
- [X] T031 [P] [US1] Implement `src/ui/RevealCard.tsx` per contracts/ui-screens.md "Reveal card":
  - an `aria-live` result line with ✓/✗, which receives focus;
  - the original, Mexican and Spain titles tagged `en-US`/`es-MX`/`es-ES`, or `reveal.spainKeptOriginal`;
  - every locked choice marked in place (no repeated list) as your pick, the right one, or wrong with all its source labels joined by ", " (`source.spainBack` replaces `source.spain` when starting in Spanish);
  - a "Next movie" button, or "See results" after the last question;
  - a "Report this title" button per contracts/ui-screens.md "Reveal card" and spec FR-021, using `navigator.share` with a clipboard fallback and `reveal.reportCopied` in a polite live region.
- [X] T032 [P] [US1] Implement `src/ui/ResultsScreen.tsx` per contracts/ui-screens.md "Results". It shows `results.score` and the Play again and Change language buttons, and focus goes to the score heading. It shows no points or best score (FR-012).
- [X] T033 [US1] Wire up the flow in `src/ui/App.tsx` (depends on T027 to T032): Start → deal a round → Question and Reveal × 10 → Results. Play again deals a new round in the same language; Change language goes back to Start. Make T025 and T026 pass.

**Checkpoint**: US1 is fully playable on the fixture build, and T023 to T026 pass.

---

## Phase 4: User Story 3, Owner releases only approved movies (Priority: P1)

**Goal**: only owner-approved movies reach players, and every approved movie passes the full release check in both languages. The real catalog replaces the fixture.

**Independent Test**: approve 12 of the 20 movies. Only those 12 appear and the other 8 are absent from the build. Breaking a rule in one record blocks the build with a message naming the movie, the language and the rule (spec US3).

### Tests for User Story 3 (write first, must fail)

- [X] T034 [P] [US3] Write `tests/unit/release-check.test.ts`, covering contracts/release-check.md:
  - every rule from RC-01 to RC-11 fires on a minimal bad input and stays silent on a good one;
  - RC-02 reads `release.minApproved` from config;
  - RC-03 needs 2 or more sources only for data-model.md MovieRecord.status `approved`;
  - RC-09 needs the genre key in both locale files;
  - messages match the format in the contract;
  - on any error the function reports failure and produces no output;
  - every `id` in the generated catalog belongs to an approved record (FR-013).
- [X] T035 [P] [US3] Create `tests/fixtures/starter-sample.md`, a 4-movie excerpt in the exact format of `starter-catalog-20-movies.md` that includes the Some Like It Hot section. Write `tests/unit/import.test.ts` per contracts/catalog-schema.md, "Import from the starter markdown (one time)":
  - the field mapping is correct, including `Pre-1968` → `NR` and `None` → `null`;
  - "drop" is detected only on the `### N.` heading or the Approved line, so Some Like It Hot's prose note "drop the movie" leaves it `draft`;
  - a movie marked both `[x]` and "drop" fails;
  - a mismatch between the overview Mexico title and the "Right answer" cell fails;
  - the import refuses to overwrite an existing output file.
- [X] T036 [P] [US3] Write `tests/e2e/leak.spec.ts`. Read every file in `dist/` and decode `\uXXXX` escapes. Then confirm that the original and Mexican titles of the fixture's draft and dropped records are absent, unless an approved record uses the same text (FR-013).

### Implementation for User Story 3

- [X] T037 [US3] Implement `src/catalog/release-check.ts`, making T034 pass. Export `runReleaseCheck(records, config, localeKeys)`, which returns `{errors, warnings, summary, playable}`. It applies RC-01 to RC-11 from contracts/release-check.md and reuses `buildChoiceOptions` from `src/game/choices.ts` for RC-04 to RC-08 and RC-11. It filters on data-model.md MovieRecord.status and projects to data-model.md PlayableMovie.
- [X] T038 [US3] Refactor `scripts/build-catalog.ts` to call `runReleaseCheck`:
  - print the message lines and the `✔ N approved (… easy, … medium, … hard) · E errors · W warnings` summary;
  - exit 1 without writing anything on error;
  - keep the T019 rule that a missing catalog file is an error.

  Confirm that `catalog:fixture`, `build:fixture` and `playwright.config.ts` still use `tests/fixtures/catalog.yaml` explicitly.
- [X] T039 [US3] Implement `scripts/import-starter-catalog.ts`, making T035 pass:
  - parse `starter-catalog-20-movies.md` into `catalog/movies.yaml` per contracts/catalog-schema.md;
  - seed data-model.md MovieRecord.alsoValid.es / MovieRecord.alsoValid.en and MovieRecord.pinned for the five starter cases listed in that contract, and map genres to genre keys;
  - print the per-movie status table;
  - refuse to overwrite.

  Accept `--in` and `--out` arguments, so tests can use the sample file.
- [X] T040 [US3] **Owner gate, blocked until the owner finishes the review.** This task produces `catalog/movies.yaml`.
  1. The owner completes and times the review in `starter-catalog-20-movies.md` and records the time (SC-007).
  2. Run `npm run catalog:import` to create `catalog/movies.yaml`.
  3. The owner checks the inferred `alsoValid`, `pinned`, `rating` and `genre` values, and resolves Some Like It Hot and Brokeback Mountain per quickstart.md §1.
  4. The owner reads every literal, invented and translated-back title for Mexican Spanish and American English wording (spec FR-006a). The owner also confirms the † draft strings and the Spanish `question.prompt` in contracts/locale-keys.md; update `src/i18n/es.ts` and the contract if anything changes.
  5. Run `npm run catalog` until it reports 0 errors.
  6. Move the markdown to `docs/archive/starter-catalog-20-movies.md` with `git mv`.

**Checkpoint**: the build uses the real, approved catalog. The release check passes with 0 errors, and T034 to T036 pass.

---

## Phase 5: User Story 2, Starting language is remembered (Priority: P2)

**Goal**: a returning player lands in the language they used last and can switch from the Start or Results screen.

**Independent Test**: finish a round in Spanish, close and reopen the game, and the Start screen is in Spanish with Spanish preselected (spec US2).

### Tests for User Story 2 (write first, must fail)

- [X] T041 [P] [US2] Write `tests/unit/device.test.ts`, the language part, per contracts/device-storage.md:
  - `ntwic.v1.language` round-trips `en`/`es` (data-model.md DeviceMemory.language);
  - a malformed value gives the default (none preselected);
  - a `localStorage` that throws falls back to memory without errors.
- [X] T042 [P] [US2] Write `tests/e2e/language-memory.spec.ts` for spec US2 scenarios 1 and 2:
  - after a Spanish round and a reload, the interface is Spanish and Spanish is preselected and focused;
  - switching language on Start changes every interface string at once, with no mixed-language text other than titles and the language picker (US2 scenario 2);
  - "Change language" on Results returns to Start with the current language preselected (US2 scenario 3).

### Implementation for User Story 2

- [X] T043 [US2] Implement `src/storage/device.ts`, the language part, making T041 pass. Export `loadLanguage()` and `saveLanguage(lang)`, which implement data-model.md DeviceMemory.language per contracts/device-storage.md, with the in-memory fallback.
- [X] T044 [US2] Wire language memory into `src/ui/App.tsx` and `src/ui/StartScreen.tsx`:
  - load the saved language at startup, set the interface language, and preselect and focus that option;
  - save on every choice or switch;
  - make sure Results → Change language returns to Start with the current language preselected.

  This makes T042 pass.

**Checkpoint**: US1, US3 and US2 all pass independently.

---

## Phase 6: User Story 4, Fresh movies across repeat rounds (Priority: P3)

**Goal**: repeat rounds on one device show movies the player hasn't seen before repeats, then the least recently seen.

**Independent Test**: play two rounds back to back. With enough approved movies at each difficulty, round 2 has no movie from round 1 (spec US4).

### Tests for User Story 4 (write first, must fail)

- [X] T045 [P] [US4] Extend `tests/unit/deal.test.ts`. Unseen movies are chosen before seen ones within each difficulty. When every movie at a difficulty is seen, the least recently shown come first. Borrowing still respects seen order (research.md R6).
- [X] T046 [P] [US4] Extend `tests/unit/device.test.ts`, the seen part. `ntwic.v1.seen` round-trips the map (data-model.md DeviceMemory.seen). Malformed JSON gives an empty map. IDs not in the current catalog are pruned on load.
- [X] T047 [P] [US4] Write `tests/e2e/fresh-movies.spec.ts`. The fixture (6/5/4 approved) can't fill two 4/4/2 rounds without repeats, so round 2 must deal all 5 movies round 1 left unseen and repeat only the rest; also check a movie is saved as seen as soon as its question shows.

### Implementation for User Story 4

- [X] T048 [US4] Extend `src/storage/device.ts` with `loadSeen(validIds)` and `markShown(id, now)`, which implement data-model.md DeviceMemory.seen per contracts/device-storage.md (pruning and in-memory fallback). This makes T046 pass.
- [X] T049 [US4] Wire seen history into `src/ui/App.tsx`. Pass `loadSeen(...)` into `dealRound` as `lastShown`, and call `markShown` when each question is displayed, not when the round ends (research.md R6). This makes T045 and T047 pass.

**Checkpoint**: all four stories pass on the fixture build and the real catalog.

---

## Phase 7: Polish and Cross-Cutting Concerns

**Purpose**: performance budget, secret scanning, CI/CD, docs and validation

- [X] T050 [P] Implement `scripts/check-size.ts` (`npm run size`). It gzips every `dist/assets/*.js` and fails if the total exceeds 50 KB (research.md R10). It also fails if any file under `dist/` contains the strings `ZodError` or `YAMLParseError` (build-time-only rule).
- [X] T051 [P] Create `.githooks/pre-push`, which runs `gitleaks git --redact` and blocks the push if it finds anything. If gitleaks isn't installed, the hook blocks the push with the hint `brew install gitleaks`, unless `SKIP_GITLEAKS=1` is set for that push on purpose. Add a `prepare` script to `package.json` that runs `git config core.hooksPath .githooks`.
- [X] T052 Create `.github/workflows/ci.yml` per research.md R11:
  - Job `verify` (pull requests and pushes):
    1. checkout with full history;
    2. gitleaks secret scan (gitleaks/gitleaks-action);
    3. setup Node 26 with npm cache;
    4. `npm ci`;
    5. `npm test` (its pre-hook builds the fixture catalog);
    6. `npm run build:fixture`;
    7. `npm run size`;
    8. `npx playwright install --with-deps chromium webkit`, then `npm run test:e2e`;
    9. if `catalog/movies.yaml` exists, `npm run catalog`, so the release check gates every pull request once the real catalog lands.
  - Job `deploy` (push to `main` only, `needs: verify`, and `if: vars.PAGES_ENABLED == 'true'`, so it stays skipped until T055): run `npm run build`, whose pre-hook builds and checks the real catalog; upload `dist/` with `actions/upload-pages-artifact`; deploy with `actions/deploy-pages`. Set permissions `pages: write` and `id-token: write`, and the environment `github-pages`.
- [X] T053 [P] Create `README.md`. Cover what the game is (one paragraph); the `npm` commands; the catalog workflow (edit `catalog/movies.yaml`, set `status`, push, and CI re-checks); the language rule (Mexican Spanish and American English only); a pointer to the spec and quickstart; and a note that development works best from a clone outside Google Drive.
- [X] T054 Run quickstart.md §2 (all automated checks and the negative RC-04 check) and §3 (manual checks 1 to 7, including the VoiceOver and phone portrait checks). Record the results in `specs/001-classic-mode-prototype/validation.md`.
- [X] T055 **Owner confirmation required, outward-facing.** Ask the owner before enabling GitHub Pages with the "GitHub Actions" source on `nsierraj/movie-title-game` (`gh api -X POST repos/nsierraj/movie-title-game/pages -f build_type=workflow`), then set the repository variable `PAGES_ENABLED=true` (`gh variable set PAGES_ENABLED --body true`). Then push, confirm the deploy job succeeds, and record the live URL in `README.md`.
- [X] T056 Run the Lighthouse mobile check against the live URL (SC-003: first question under 3 s) and add the result to `specs/001-classic-mode-prototype/validation.md`.
- [X] T057 **Owner task.** Run the playtest per quickstart.md §5 with 5 family members. Record per-person time to first question, score, whether they asked for another round, and any title disputes in `specs/001-classic-mode-prototype/playtest-results.md`. Decide go or no-go for step 2 against SC-001 (3 of 5) and SC-005. *Done 2026-12-27: the owner judged it acceptable (go); per-player figures were not recorded.*

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup, and blocks every story.
- **US1 (Phase 3)**: depends on Foundational only, using the fixture catalog.
- **US3 (Phase 4)**: depends on Foundational. T037 to T039 can run in parallel with US1. T040 is blocked on the owner's review, not on code.
- **US2 (Phase 5)**: depends on Foundational. It touches `App.tsx` and `StartScreen.tsx`, so do it after T033 to avoid conflicts.
- **US4 (Phase 6)**: depends on US1 (`deal.ts`) and on US2 (`device.ts`), because both phases touch the same files.
- **Polish (Phase 7)**: T050, T051 and T053 can start any time after Setup. T052 needs T050. T054 needs every story phase. T055 needs T052 and T040. T056 needs T055. T057 needs T056.

### User Story Dependencies

- **US1 (P1)**: independent; it plays on the fixture.
- **US3 (P1)**: independent of US1's UI; it uses only `src/game/choices.ts` from Foundational.
- **US2 (P2)**: independent behavior, but it shares `App.tsx` and `StartScreen.tsx` with US1.
- **US4 (P3)**: builds on `deal.ts` (US1) and `device.ts` (US2).

### Within Each Story

Tests first, confirmed failing. Then pure logic in `src/game/` or `src/catalog/`. Then UI components. Then wiring in `App.tsx`. Then confirm the tests pass.

### Parallel Opportunities

- Setup: T002 to T007 together, after T001.
- Foundational tests: T008 to T012 together. Implementation: T013 to T015, T017, T020 and T021 together. Then T016 → T018 → T019 → T022.
- US1: T023 to T026 together. Then T029 to T032 together, after T027 and T028.
- US3 alongside US1: T034 to T036 together, then T037 → T038, and T039 independently.
- US2 tests T041 and T042 together. US4 tests T045 to T047 together.

---

## Parallel Example: User Story 1

```bash
# Tests first, together:
Task: "Write tests/unit/deal.test.ts (T023)"
Task: "Write tests/unit/round.test.ts (T024)"
Task: "Write tests/e2e/round.spec.ts (T025)"
Task: "Write tests/e2e/accessibility.spec.ts (T026)"

# After T027 (deal.ts) and T028 (round.ts), the screens together:
Task: "Implement src/ui/StartScreen.tsx (T029)"
Task: "Implement src/ui/QuestionScreen.tsx (T030)"
Task: "Implement src/ui/RevealCard.tsx (T031)"
Task: "Implement src/ui/ResultsScreen.tsx (T032)"
```

---

## Implementation Strategy

### MVP first (US1 on the fixture)

1. Phase 1 Setup, then Phase 2 Foundational.
2. Phase 3 (US1). **Stop and validate**: play a full round in each language on `npm run preview`.
3. That is a playable demo on 15 fixture movies, enough to check feel and wording while the owner
   finishes the catalog review.

### Incremental delivery

1. US1, then US3. US3 code can run in parallel with US1, and the real catalog lands once the
   owner's review (T040) is done.
2. US2, the language memory.
3. US4, fresh movies.
4. Polish: CI, size budget, secret scan, README, validation. Then T055 deploy with owner
   confirmation, then the playtest (T057).

### Owner-dependent tasks

- **T040** (catalog review and import), **T055** (enabling GitHub Pages) and **T057** (playtest)
  need the owner. Everything else can be done by an implementer working only from this folder's
  design documents.

---

## Notes

- [P] = different files, no dependencies on incomplete tasks.
- Commit after each task or logical group. Run `npm test` before each commit.
- Never put a real catalog title into a test assertion that would break when the owner edits the
  catalog. Tests use `tests/fixtures/` only.
- The 2,825 and 950 scoring checks are N/A in step 1, per the plan's Constitution Check.
