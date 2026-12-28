# Implementation Plan: Progression and Survival (Build Step 2)

**Branch**: `main` (no feature branch) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

Step 2 moves every scored round to a small backend:
- **Backend**: a Cloudflare Worker with a D1 (SQLite) database, both on the free plan. The owner
  chose this on 2026-12-27.
- **What the Worker does**: holds the catalog, deals Classic and Survival questions, checks
  answers, and calculates points, combos, XP, levels, personal bests and 15 badges. It reuses the
  same pure game logic in `src/game/` as the release check and the tests.
- **What the browser gets**: the GitHub Pages front end no longer ships the catalog. It receives
  each question without the answer, and gets the reveal only once the answer has locked.
- **New screens and features**: a mode picker, a status bar during play, richer results, a progress
  screen, a connection banner with retry and resume, a one-tap report that goes to the server, and
  home-screen install.
- **Owner tools**: local scripts, with no admin endpoint, for reports, data export and deletion,
  and the exit test.
- **Catalog**: grows from 20 to 40 movies through the step 1 review.

## Technical Context

**Language/Version**: TypeScript 7.1 on Node 26 for scripts and tests. The Worker runs on the
Cloudflare Workers runtime, with `compatibility_date` set when the Worker is created. Step 1's
explicit `.ts` imports and erasable-only syntax still apply. The research probe confirmed that
wrangler bundles them.

**Primary Dependencies**:
- Front end: Preact 11 and Vite 8, unchanged.
- Worker: no runtime dependencies. Routing is a small hand-written `switch` over 7 routes.
- Dev only: `wrangler` 4.177, `@cloudflare/vitest-plugin` 1.13, `@cloudflare/workers-types`.
- Build time only, unchanged: `yaml` and `zod`.

**Storage**:
- Cloudflare D1: devices, rounds, questions, answers, progress, badges, reports, play days.
- Browser `localStorage`: `ntwic.v1.language`, `ntwic.v1.mode`, `ntwic.v1.device`.
- Catalog and config stay YAML files in the repo, bundled into the Worker at deploy.

**Testing**:
- Vitest 5 with two projects: `unit` (Node) and `worker` (`@cloudflare/vitest-plugin` with local
  D1 and migrations).
- Playwright 1.66 with axe. Its webServer starts `wrangler dev` and `vite preview`.

**Target Platform**:
- Front end: same browsers as step 1, on GitHub Pages at `/movie-title-game/`, installable.
- API: Cloudflare Workers at a `workers.dev` address.

**Project Type**: web app, with a static front end and a serverless API in one repository.

**Performance Goals**:
- First question in under 3 s on a mid-range phone over 4G, on a first visit: page load plus two
  requests (session, round), with no CORS preflights (R12).
- Each answer's reveal in under 500 ms on 4G.
- Browser JS at or under 50 KB gzipped, now without the catalog.

**Constraints**:
- $0 a month: Workers Free plan, 100k requests a day, 100k D1 rows written a day.
- No login and no personal data; the browser never sees the answer before it locks.
- Bilingual parity; keyboard and screen-reader playable.
- A lost connection is announced and retried.

**Scale/Scope**:
- About 5 to 20 players, 40 movies, about 25 requests and 40 row writes per round.
- 6 screens (start, question, reveal, results, progress, about), about 60 new locale keys and
  15 badges.

No NEEDS CLARIFICATION items remain. Every choice is in [research.md](./research.md) (R1 to R18).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Pre | Post |
|---|---|---|---|
| I. Title accuracy | Only approved records reach the Worker bundle (the release check is unchanged; RC-02 is now per difficulty). The 20 new movies go through the step 1 review: two Mexico sources, owner approval of every title. Reports go to a server queue the owner resolves (contracts/owner-tools.md). | ✅ | ✅ |
| II. Fair questions | `src/game/choices.ts` is shared by the release check and the Worker, so what the check proves is what players see. RC-04 to RC-08 run on all 40 or more movies in both languages and block the deploy. | ✅ | ✅ |
| III. Bilingual parity | All new strings are locale keys in both files (contracts/locale-keys.md). Level names in config carry `en` and `es`, and the i18n test covers them and every badge's four strings. All values are [Proposed] until the owner approves them. | ✅ | ✅ |
| IV. Server holds the answers | The step 1 exception ends. The Worker deals, checks and scores. Pre-lock responses have a fixed key set with no answer data (contracts/api.md, no-leak rule), asserted by Worker tests. The browser bundle drops the catalog, and the leak test checks `dist/` for every catalog title. No secrets reach the browser; the Cloudflare token lives only in GitHub secrets. | ✅ | ✅ |
| V. Tunable without code | Points, combo, XP, level costs and names, Survival sequence and lives, badge numbers and limits all live in `config/game.yaml`. Tests derive expected values from it, plus fixed regression checks for 2,825 and 950 (RC-12). The catalog review tool (F9) is due by launch (constitution v1.1.0); until then YAML editing plus the release check is the approved route. | ✅ | ✅ |
| VI. Accessible, fast, free | Keyboard, `lang`, ✓/✗ symbols, axe on every screen, the progress bar with `aria-valuetext`, and lives as text plus symbols. Workers don't sleep, so SC-004 isn't hit by cold starts; it is measured after idle. $0 on the Workers Free plan, as the owner decided (PRD row updated). Posters are still not used. Lost connections are announced, keep the question, and retry (R10). | ✅ | ✅ |
| VII. Prove before building | Step 1's exit test passed (go, 2026-12-27). Scope is PRD step 2 plus the owner's three clarifications. Daily, leaderboards, nicknames, sharing, filters, TMDB and recovery codes stay out. One new service, justified below. | ⚠️ justified | ⚠️ justified |
| Privacy | Stores only a server-made device ID, rounds, answers, progress, badges and reports. Nothing about IP addresses is stored, not even a hash (R13). The About text says so in both languages. The owner can export everything and delete any device. | ✅ | ✅ |
| Licensing | No TMDB data or images, so no attribution is needed yet. Non-commercial. | ✅ | ✅ |
| Workflow gates | All four required tests are in CI: choice rules on every movie in both languages; config-driven scoring with 2,825 and 950; no-leak-before-lock (Worker tests and the leak spec); locale completeness. gitleaks runs in CI and the pre-push hook. | ✅ | ✅ |

**Result**: pass. The one item recorded in Complexity Tracking is justified.

## Project Structure

### Documentation (this feature)

```text
specs/002-progression-survival/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R18
├── data-model.md        # Phase 1: D1 tables, derived values, state changes
├── quickstart.md        # Phase 1: run, validate, exit test
├── contracts/
│   ├── api.md              # endpoints, shapes, errors, no-leak rule
│   ├── config-schema.md    # step 2 config sections, rules, badge test table
│   ├── locale-keys.md      # new and changed strings, badge and level names
│   ├── ui-screens.md       # start, question, reveal, results, progress, banner, install
│   ├── owner-tools.md      # npm run owner commands
│   └── release-check.md    # RC-02 per difficulty, RC-12, fixture flag
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

New and changed paths only. Everything else is as in step 1.

```text
catalog/movies.yaml             # grows to 40+ approved
config/game.yaml                # version 2: scoring, combo, xp, levels, survival, badges, limits
migrations/
└── 0001_step2.sql              # D1 tables (data-model.md)
wrangler.jsonc                  # Worker name, D1 binding; no vars (TEST_SEED_ENABLED only via wrangler dev --var and Vitest)
server/                         # the Worker; imports src/game and src/generated, never src/ui
├── index.ts                    # fetch handler: CORS, size cap, routing, errors
├── routes/
│   ├── session.ts              # device, progress and resume in one call
│   ├── me.ts                   # announced
│   ├── rounds.ts               # start, answer, next
│   └── reports.ts
├── db.ts                       # typed D1 queries and batches
├── views.ts                    # QuestionView / RevealView / Results builders (the no-leak boundary)
├── limits.ts
└── day.ts                      # US Eastern day
src/
├── game/
│   ├── scoring.ts              # new: points and combo
│   ├── progress.ts             # new: XP, levels, personal best
│   ├── badges.ts               # new: badge rules
│   ├── survival.ts             # new: difficulty by position, next movie without repeats
│   ├── deal.ts                 # changed: freshness from a server-supplied lastShown map
│   └── round.ts                # removed: round state moves to the server
├── api/
│   ├── client.ts               # new: fetch with timeout, retry and backoff, error mapping
│   └── device.ts               # new: device ID in localStorage
├── storage/device.ts           # changed: language and mode only; deletes the old ntwic.v1.seen
├── i18n/en.ts, es.ts           # new keys (contracts/locale-keys.md)
├── ui/
│   ├── App.tsx                 # changed: server-driven state, resume, banner
│   ├── StartScreen.tsx         # mode picker, level line, progress link
│   ├── StatusBar.tsx           # new: progress, score, combo, lives
│   ├── QuestionScreen.tsx, RevealCard.tsx, ResultsScreen.tsx   # changed
│   ├── ProgressScreen.tsx      # new
│   └── ConnectionBanner.tsx    # new
└── generated/                  # catalog.json (Worker only), config.json (both)
public/
├── manifest.webmanifest        # new
└── icons/                      # new: 192, 512, maskable, apple-touch 180
scripts/
├── build-catalog.ts            # changed: --fixture flag, RC-02 per difficulty, RC-12
├── check-size.ts               # changed: also fails on any catalog title in dist/
└── owner.ts                    # new (contracts/owner-tools.md)
tests/
├── unit/                       # + scoring, progress, badges, survival, day, config rules
├── worker/                     # new: api contract, no-leak, idempotency, resume, limits, owner SQL
└── e2e/                        # updated for the API; + survival, offline, progress, install manifest
vitest.config.ts                # projects: unit, worker
.github/workflows/ci.yml        # verify → deploy-api → deploy-pages
.gitignore                      # + exports/, .wrangler/
```

**Structure Decision**: one repository and one package. The Worker in `server/` and the front end
in `src/ui/` both depend on the pure logic in `src/game/`. Neither depends on the other, and the
browser never imports `src/generated/catalog.json`, so a misplaced import can't leak answers. A
lint-style unit test checks that no file under `src/ui/` or `src/api/` imports `catalog.json` or
`server/`.

## Sequencing constraints for tasks

1. **Catalog before the new minimums.** `release.minPerDifficulty` (12/14/14) fails the real
   catalog until the 20 new movies are approved. Until then, CI's `npm run catalog` would go red.
   The config change to RC-02 lands in the same commit as, or after, the movie that completes the
   last difficulty. Catalog drafting can start right away, in parallel with the code.
2. **The API goes live before the page that needs it.** The step 2 front end can't play without
   the API, so `deploy-pages` also needs `vars.API_ENABLED == 'true'`. Until the owner finishes the
   Cloudflare setup (quickstart §1), merges to `main` deploy nothing, and the live site stays on
   step 1.
3. **Owner approvals before family release.** Level names, badge names, interface text and the
   20 movies must be approved before the link goes to the family. Code can merge before then with
   the [Proposed] values, because nothing deploys until step 2 above.

## Risks

| Risk | Response |
|---|---|
| Someone with the URL scripts device or round creation and uses up D1's 100k daily writes | A per-device daily round limit in config and a body-size cap (R13). A `daily-limit` message instead of endless retries. Mass device creation is unguarded by design, since nothing about IPs is stored; if it happens, a Cloudflare-side limit is the next step (to be checked against the Free plan then) |
| iPhone home-screen app and Safari keep separate storage, so a player "loses" progress | Accepted in step 2 and stated in the spec's edge cases. The recovery code is the first should-have after launch |
| Free-plan terms change | D1 export is one command (`npm run owner -- export`). The game logic is plain TypeScript, so moving providers means rewriting `server/db.ts`, not the rules |
| Proposed names are unwelcome to the owner | Every name is config or locale data; editing it changes no logic |

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| A new hosted service, a Cloudflare Worker with D1, under Principle VII | Principle IV requires server-side dealing, checking and scoring once scores, XP or badges are recorded. The PRD puts the backend in step 2. | Keeping scoring in the browser breaks Principle IV, since anyone could forge progress. A backend with an admin web UI adds an attack surface and more code than local owner scripts. Supabase pauses idle free projects, and Render sleeps (research R1). |
