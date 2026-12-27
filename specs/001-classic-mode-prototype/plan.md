# Implementation Plan: Classic Mode Prototype (Build Step 1)

**Branch**: `main` (no feature branch) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

Build a static, bilingual Classic-mode quiz: 10 questions, 4 choices, a reveal card, and a
correct count. It draws on the owner-approved starter movies and has no backend. The owner
finishes the timed review in the starter markdown, and a one-time import turns it into
`catalog/movies.yaml`. A build-time release check validates every approved record in both
languages and emits only approved data. The game is a small Preact single-page app deployed to
GitHub Pages by a CI pipeline that blocks the deploy when any check fails.

## Technical Context

**Language/Version**: TypeScript 7.1 on Node 26. Node runs the build scripts directly with native type stripping, so the code uses explicit `.ts` imports and only type syntax that can be erased.

**Primary Dependencies**: Preact 11 (UI), Vite 8 with `@preact/preset-vite` (build). Build-time only: `yaml` 2.9 and `zod` 4.6

**Storage**: `localStorage` on the player's device (language, movies seen); catalog and config as YAML files in the repo

**Testing**: Vitest 5 (unit tests), Playwright 1.66 with `@axe-core/playwright` 4.14 (end-to-end and accessibility)

**Target Platform**: current mobile and desktop browsers (Safari iOS, Chrome Android, desktop Chrome, Safari, Firefox and Edge); hosted on GitHub Pages at `/movie-title-game/`

**Project Type**: static web app (single front-end project, no backend)

**Performance Goals**: first question on screen in under 3 s on a mid-range phone over 4G; main JS bundle including the catalog at or under 50 KB gzipped

**Constraints**: no network calls after page load; no personal data; no secrets; $0 hosting; bilingual parity; keyboard and screen-reader playable

**Scale/Scope**: 10 to 20 movies, 5 playtesters, 3 screens plus the reveal card, about 40 locale strings

No NEEDS CLARIFICATION items remain. The stack was confirmed by a test build (see
[research.md](./research.md)).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Pre | Post |
|---|---|---|---|
| I. Title accuracy | `status: approved` is the only path into the build. Two sources are required for approval (RC-03). Disputed titles are blocked through `alsoValid` (RC-05). The leak test confirms that no unapproved title ships. The reveal card has a one-tap "Report this title" that uses the share sheet or clipboard (FR-021), with no server needed. The server-side report queue (F10) arrives in step 2. | ✅ | ✅ |
| II. Fair questions | The section 3 rules are coded once in `src/game/choices.ts` and run by the release check for every approved movie in both languages (RC-04 to RC-08). Any failure blocks the deploy. The length rule is a warning (RC-11), matching its SHOULD. | ✅ | ✅ |
| III. Bilingual parity | Typed `en`/`es` dictionaries hold only American English (`en-US`) and Mexican Spanish (`es-MX`, tú). A missing key fails the TypeScript build, and a unit test catches extra or empty keys. Every title carries its own `lang`, and Spain's real titles are tagged `es-ES`. | ✅ | ✅ |
| IV. Server holds answers | **Exception claimed**: step 1 records nothing anyone can cheat (no score saved, no leaderboard), so answers may ship in the browser, as the constitution allows. No secrets exist in step 1. | ✅ (exception) | ✅ (exception) |
| V. Tunable without code | Round shape, difficulty mix, borrow order, choice count, length ratios and release minimum all live in `config/game.yaml`; tests read their expected values from it. The catalog is edited as YAML, not code. The 2,825 and 950 maximum checks are **N/A in step 1**, because there is no scoring; they arrive in step 2. | ✅ | ✅ |
| VI. Accessible, fast, free | Keyboard round, `lang` tagging, ✓/✗ symbols and an axe scan are all in end-to-end tests. A 50 KB budget is enforced in CI, plus a manual Lighthouse check. GitHub Pages costs $0. Posters are not used. The lost-connection rule is N/A: nothing uses the network after load. | ✅ | ✅ |
| VII. Prove before building | Scope is exactly PRD step 1. Out-of-scope items stay out (see spec). Preact is the one framework added and is justified below. | ⚠️ justified | ⚠️ justified |
| Privacy | Only `language` and `seen` are stored, on the device. The About panel says so in both languages. Nothing is sent anywhere. | ✅ | ✅ |
| Licensing | No TMDB data or images in step 1, so no attribution is needed yet. Non-commercial. | ✅ | ✅ |
| Workflow gates | The choice-rule test, locale completeness and secret scan (gitleaks in CI and a local pre-push hook) all run. The no-leak-before-lock check is N/A (Principle IV exception). Scoring tests are N/A in step 1. | ✅ | ✅ |

**Result**: pass. The one item recorded in Complexity Tracking is justified.

## Project Structure

### Documentation (this feature)

```text
specs/001-classic-mode-prototype/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R12
├── data-model.md        # Phase 1: entities, validation, state changes
├── quickstart.md        # Phase 1: validation and playtest guide
├── contracts/
│   ├── catalog-schema.md   # catalog/movies.yaml format and the one-time import
│   ├── release-check.md    # RC-01 to RC-11, messages, leak test
│   ├── config-schema.md    # config/game.yaml
│   ├── device-storage.md   # localStorage keys
│   ├── locale-keys.md      # every interface string in both languages
│   └── ui-screens.md       # screens, focus, input and language rules
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
catalog/
└── movies.yaml                 # source of truth after the one-time import
config/
└── game.yaml                   # every tunable value
docs/archive/                   # starter markdown moves here after import
scripts/
├── import-starter-catalog.ts   # one time: starter markdown → catalog/movies.yaml
├── build-catalog.ts            # validate + release check → src/generated/*.json
└── check-size.ts               # gzip budget for dist/
src/
├── catalog/schema.ts           # zod schemas for the catalog and config (build time only)
├── game/                       # pure logic, no DOM
│   ├── types.ts
│   ├── normalize.ts
│   ├── choices.ts              # shared by the game and the release check
│   ├── deal.ts
│   └── random.ts               # seedable random generator
├── i18n/
│   ├── en.ts
│   ├── es.ts                   # typed against en
│   └── index.ts
├── storage/device.ts           # localStorage with in-memory fallback
├── ui/
│   ├── App.tsx
│   ├── StartScreen.tsx
│   ├── QuestionScreen.tsx
│   ├── RevealCard.tsx
│   ├── ResultsScreen.tsx
│   └── styles.css
├── generated/                  # git-ignored build output: catalog.json, config.json
└── main.tsx
tests/
├── unit/                       # normalize, choices, deal, storage, i18n parity, release check
└── e2e/                        # round (keyboard), language memory, double tap, lang, axe, leak
.github/workflows/ci.yml        # gitleaks → catalog (release check) → unit → build → e2e → size → Pages deploy
index.html
package.json
tsconfig.json
vite.config.ts                  # base: '/movie-title-game/'
playwright.config.ts            # desktop Chromium + mobile WebKit portrait
```

**Structure Decision**: a single static front-end project at the repository root. Pure game logic
in `src/game/` has no DOM or storage dependencies, so the browser and the build-time release check
run the same code. Step 2 can add a `backend/` folder alongside without moving anything.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| UI framework (Preact, about 5 KB gzipped) under Principle VII | Focus handling, live regions, per-element `lang` and locale switching across screens are easier to get right and test as components. Steps 2 and 3 add Survival, daily, leaderboards and filters. | Vanilla TypeScript would work for three screens. But hand-managed DOM updates and focus make the accessibility requirements error-prone, and a rewrite would be likely at step 2. |
