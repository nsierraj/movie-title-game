# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A bilingual quiz about the titles American movies were released under in Mexico: a Preact frontend
on GitHub Pages, and a Cloudflare Worker with a D1 database that deals and scores every round.

`main` is what the live site serves: Classic, Survival, XP, levels and badges
(`specs/002-progression-survival/`), the daily challenge (`specs/003-daily-challenge/`), leaderboards
with nicknames (`specs/004-leaderboards/`), decade and rating filters (`specs/005-filters/`), the list of
missed titles (`specs/006-missed-titles/`), recovery codes (`specs/007-recovery-code/`), sound
(`specs/008-sound/`), private groups (`specs/010-family-groups/`), hints (`specs/011-hints/`), a welcome screen that offers new players a nickname (`specs/015-welcome/`), and the redesign: a menu on every
screen, saved rounds, the marquee look and Palomitas, the character (`specs/012-redesign/`).

## Commands

Requires Node 26 or later: scripts run `.ts` files directly.

```sh
npm run dev:api          # Worker + local D1 on :8787 (run first, in its own terminal)
npm run dev              # frontend, pointed at :8787
npm run typecheck        # browser and server tsconfigs
npm test                 # unit tests (Vitest project "unit")
npm run test:worker      # Worker tests against local D1 (Vitest project "worker")
npm run test:e2e         # Playwright, desktop Chromium + mobile WebKit; starts its own API and build
npm run catalog          # release check on the real catalog
npm run build && npm run size   # production build, 50 KB gzip budget, no titles in dist/
```

Single tests:

```sh
npx vitest run --project unit tests/unit/survival.test.ts -t "never repeats"
npx vitest run --project worker tests/worker/classic.test.ts
npx playwright test survival --project=desktop-chromium --retries=0
```

There is no linter.

`npm run owner -- <command>` holds the owner's tools (reports, export, delete a device, nicknames, exit test).
Without `--local` they act on the live database, so run them that way only when the owner asks.

`src/generated/` (git-ignored) holds the catalog and config JSON that the Worker and browser import.
`dev`, `dev:api`, `test`, `test:worker`, `build:fixture` and the e2e scripts fill it with the
15-movie test catalog; `catalog` and `build` fill it with the real one. Calling `npx vitest` directly
skips that step, so run `npm run catalog:fixture` first if the last command was `catalog` or `build`.
For the same reason, a Worker deploy must come right after `npm run catalog`.

## Architecture

- **`src/game/`** is pure logic (dealing, choices, scoring, levels) shared by the Worker, the browser
  and the tests. It takes config and a seeded RNG as arguments.
- **`server/`** is the Worker. `index.ts` handles CORS and routing, `routes/` the flow, `db.ts` the
  queries. `migrations/` is the D1 schema.
- **`src/ui/`** only shows what the API returns; `App.tsx` holds the screen state. The browser stores
  its device ID, language, mode and the last results shown, never progress.
- **`src/catalog/`** and `scripts/` run at build time only: they validate `catalog/movies.yaml` and
  `config/game.yaml` (the RC-xx release checks) and write `src/generated/`.

Rules that span files:

- **No answer leaks before the lock.** `server/views.ts` is the only place that builds question
  responses. A `QuestionView` is four bare texts with one shared language tag. Never add a field that
  hints at the answer, including a Spain title's `es-ES` tag; `tests/worker/no-leak.test.ts` fixes the
  exact key set. Browser code must not import `catalog.json` or anything in `server/`.
- **Requests can repeat or race.** The client retries, so `answer` and `next` are idempotent: a D1
  batch inserts with `ON CONFLICT DO NOTHING`, and dependent statements run only
  `WHERE ... changes() = 1`. Statement order in those batches matters.
- **Classic deals all 10 questions at the start; Survival deals one per `next`**, because difficulty
  depends on position and no movie may repeat.
- **A hint is stored on its question** (`round_question.hint_json`, the positions taken out). The server picks them and
  halves the points; the hints left are a count, never stored. The daily has none.
- **Every change of screen goes through `open` or `enter` in `App.tsx`**, never `setScreen` alone: they save the round
  being left and keep the browser's history. The player can leave while a request is on its way, so a reply checks
  `onShow` or `visit` before it changes the screen. Play never drops a saved round without asking.
- **A daily is a `round` row with a `daily_date`.** Its `mode` column says `classic`, because the CHECK
  can't change without rebuilding a table live answers cascade from. Load rounds through `asRound` in
  `server/db.ts`, which turns them into mode `daily`, and add `daily_date IS NULL` to any SQL that
  filters rounds by mode. It ends when its last answer locks, not on `next`.
- **Leaderboards are queries over finished rounds** (`server/routes/board.ts`), never stored scores. A board
  closes on the first request after midnight: `settleBoards` records the winner and awards the badge. Call it
  before anything that shows a result or changes a nickname. Only that file builds data about other
  players' scores: nickname, rank, score and time, never a device ID. The word list is in `server/word-filter.ts`.
- **Private groups are private** (`server/routes/groups.ts`). Someone outside a group gets the same `group-gone`
  whether it exists or not, and members are sent as a nickname and a `ref`. `player.public = 0` keeps a player off
  every public board, winner and badge, so add `p.public = 1` to any new SQL about public players. The member with
  the lowest `group_member.id` manages the group; nothing stores it.
- **A filtered round has a `filter_json`** and never counts for a personal best, a board or its badge. Add
  `filter_json IS NULL` to any SQL that ranks or compares rounds, and deal through `poolOf` in
  `server/routes/rounds.ts`. A movie outside every `filters.decades` group fails the release check (RC-13), so
  the first 2020s movie needs a config change.
- **Missed titles are a query over locked answers** (`server/routes/missed.ts`), never stored. Only send movies
  the device has already answered.
- **A device ID is a player, and a player can be on several devices**: a recovery code (`server/routes/recovery.ts`)
  returns the player's device ID, so two browsers can send requests for the same round. Never log or return a code
  or device ID anywhere else.
- **Sounds play on the server's replies**, in `App.tsx`, never when a screen draws, so a reload repeats none. Any tap
  that leads to one calls `audio.wake()` first, because browsers allow sound only from a tap.
- **API calls are CORS simple requests**: POST, `text/plain`, device ID in the body, no custom
  headers. Anything else adds a preflight.
- **`src/api/types.ts` is a hand-kept copy** of the response types in `server/views.ts`. Change both,
  plus `contracts/api.md`.
- **Balance values live in `config/game.yaml`**, not in code. Tests derive expected values from it,
  with fixed checks for the published maximums (2,825 Classic, 950 daily).
- `?now=<ISO time>` sets the server's clock, for testing dates; it needs `TEST_SEED_ENABLED` like `seed`.
- `?seed=N` gives a repeatable deal, only when `TEST_SEED_ENABLED` is set (local scripts and tests).
  In Survival it covers the first question only.

Colors are variables in `src/ui/styles.css`, with a dark set under `:root[data-theme='dark']`. A new color needs both, and
pink text uses `--rosa-text`, not `--rosa`. The script in `index.html` and `src/ui/theme.ts` pick the look; keep them in step.

TypeScript: imports need explicit `.ts`/`.tsx` extensions, and syntax must be erasable (no enums or
parameter properties).

## Content and language

- The interface is American English and Mexican Spanish (tú) only. Spain's real titles are game
  content, tagged `es-ES`. Every string goes in both `src/i18n/en.ts` and `es.ts`, and in
  `contracts/locale-keys.md`.
- The owner reviews movies with `npm run review` (`review/`, `scripts/review.ts`, `specs/009-review-tool/`): a page on
  their Mac that saves to `catalog/movies.yaml`. Add researched movies as `draft`; the owner approves them there. The
  tool runs the release check itself, so give a new rule plain words in `review/words.ts`.
- Only `approved` movies reach players. Approval needs two independent sources for the Mexican title
  (TMDB alone doesn't count) and is the owner's decision, so never set a record to `approved`
  without it.

## Workflow

- The project uses GitHub Spec Kit. `.specify/memory/constitution.md` overrides other practices;
  `movie-title-game-prd.md` defines product behavior. Each feature's spec, plan, contracts and
  `tasks.md` are in `specs/`; tick tasks off there and keep the contracts in step with the code.
- `.specify/feature.json` is git-ignored. In a fresh clone, recreate it with
  `{"feature_directory": "specs/015-welcome"}`.
- The pre-push hook runs gitleaks and blocks the push if it isn't installed.
- `main` takes changes only through a pull request with `verify` and `e2e` passing. **Merging deploys**:
  migrations and the API first, then the page. Put `[skip ci]` in the merge message of a docs-only
  change, never in the pull request's own commits.
- The repo is public. Playtesters appear as P1 to P5, never by name.
- Work from a clone outside Google Drive or other synced folders.
