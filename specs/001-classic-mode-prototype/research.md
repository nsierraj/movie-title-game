# Research: Classic Mode Prototype (Build Step 1)

**Date**: 2026-12-27 | **Plan**: [plan.md](./plan.md)

Each item lists the decision, why it was made, and what else was considered. Package versions were
checked against the npm registry on 2026-12-27. A throwaway build in the scratchpad confirmed the
stack works together (Vite 8 + Preact 11 + TypeScript 7 + Vitest 5, with `base: '/movie-title-game/'`
producing correct asset paths).

## R1. Catalog source of truth

- **Decision**: the owner finishes and times the review in `starter-catalog-20-movies.md` as it is
  now. A one-time import script then converts it to `catalog/movies.yaml`, and the owner checks
  that file once. From then on the YAML file is the only source of truth; the markdown is moved
  to `docs/archive/` and no longer read by anything.
- **Rationale**: the owner chose this (2026-12-27). It leaves the timed review (SC-007)
  untouched. It also gives a strict, validated home to the fields the markdown only has as
  prose: also-valid titles, pinned types, a Spain title kept apart from the Spain choice, and
  ratings mapped to a fixed list.
- **Alternatives considered**: parsing the markdown at every build (one familiar file, but one
  formatting slip breaks the build, and new fields need strict extra lines); converting to YAML
  before the review (one source from day one, but the timed review would happen in a less
  readable file).

## R2. Front-end approach

- **Decision**: a static single-page app built with Vite 8 and TypeScript 7, using Preact 11
  for the UI.
- **Rationale**: Preact adds about 5 KB gzipped. Screens as components make focus handling,
  locale switching and per-element `lang` tagging easier to get right and to test. Steps 2 and
  3 add several screens (Survival, daily, leaderboards, filters), so a component model now
  avoids a rewrite later.
- **Alternatives considered**: vanilla TypeScript with hand-written DOM updates (smallest, and
  enough for three screens, but accessible focus and state handling get error-prone as screens
  grow); React (same model, about 10 times the size); Svelte (also small, but a second syntax
  for little gain). Preact is recorded in Complexity Tracking under Principle VII.

## R3. Catalog validation and the release check

- **Decision**: a build-time Node script, `scripts/build-catalog.ts`, run directly by Node 26,
  which strips TypeScript types natively. A test run on 2026-12-27 confirmed it works. For
  this, imports use explicit `.ts` extensions, and `tsconfig` sets `allowImportingTsExtensions`,
  `erasableSyntaxOnly` and `verbatimModuleSyntax`. No enums or parameter properties are allowed,
  and `src/game/` follows the same rules because the script imports it. It parses `catalog/movies.yaml` and
  `config/game.yaml`, validates both against zod schemas, then runs the release check using the
  same choice-building module the game uses (`src/game/choices.ts`). It writes
  `src/generated/catalog.json` with approved records only, stripped of sources and notes. Any
  error stops the build.
- **Rationale**: a single choice-building module serves both the game and the check, so the
  check proves what players will actually see (FR-014). Zod and the YAML parser run only at
  build time: the scratchpad build showed zod adds about 20 KB gzipped if it reaches the
  browser.
- **Alternatives considered**: JSON Schema with Ajv (no TypeScript types for free); validating
  in the browser (ships unapproved data and the validator, which breaks FR-013 and the size
  budget).

## R4. Title comparison (normalization)

- **Decision**: before comparing any two titles, lowercase them, decompose with Unicode NFD and
  drop combining marks (accents), drop `¿ ? ¡ !` and other punctuation, and collapse whitespace.
  Articles are kept.
- **Rationale**: *Rápido y furioso* and *Rapido y furioso!* must count as the same text for the
  duplicate rule and the also-valid rule. Dropping articles would wrongly treat *La cruda* as
  *Cruda*.
- **Alternatives considered**: fuzzy matching (catches typos, but gives false matches between
  real titles such as the two *¿Y dónde está…?* movies, which are a deliberate trap).

## R5. Choice building rules (implements PRD section 3 and FR-008/009)

For one movie and one starting language:

1. Take the four wrong-answer options for that language and drop empty ones.
2. **Release error (RC-06)** if a Spain option is set while Spain kept the original title or
   shares Mexico's (normalized). A missing Spain option is fine; a Spain option that shouldn't
   exist is a data mistake.
3. Merge options whose normalized text matches, combining their source types. A choice that
   matches Spain's title also gets the Spain type, so *Solo en casa* is labeled both "literal" and
   "Spain's title".
4. **Release error** if any remaining option matches the correct answer or a title in
   `alsoValid` for that language. The data is wrong, and dropping the option silently would hide
   the mistake.
5. **Release error** if fewer than 3 options remain.
6. If the record pins types, those choices are always used; the rest are picked at random up to
   3.
7. Shuffle the 3 wrong choices together with the correct one.
8. **Release warning, not an error**: the correct answer is more than 1.6 times, or less than 0.6
   times, the average length of the wrong choices. This is a SHOULD in the constitution, so it is
   reported, not blocked.

## R6. Dealing a round (FR-001 to FR-003)

- **Decision**: for each difficulty, put unseen movies first in random order, then seen movies
  from least to most recently shown. Take the number the config asks for (4/4/2). If a
  difficulty runs short, fill from the nearest one: easy takes from medium then hard, medium from
  easy then hard, and hard from medium then easy. Order the round easy to hard. A movie counts as
  "seen" when its question is shown.
- **Rationale**: this matches the spec's edge cases and the PRD's "oldest-seen first" rule.
  Randomness comes from an injected, seedable random generator, so tests are repeatable.
- **Alternatives considered**: marking movies seen only when a round finishes (but a reload would
  then replay the same opening questions).

## R7. Localization

- **Decision**: two typed message dictionaries, `src/i18n/en.ts` and `src/i18n/es.ts`. The
  Spanish file is typed against the English file's keys, so a missing key fails the TypeScript
  build. A unit test also fails on empty strings or extra keys. Only two variants are used:
  American English (`en-US`) and Mexican Spanish (`es-MX`), with Spanish copy addressing the
  player as tú. The page's `lang` follows the interface language. Every displayed title carries
  its own `lang`: `en-US`, `es-MX`, or `es-ES` for Spain's real titles, which are the only
  Castilian text in the game. That way screen readers switch pronunciation (FR-018). Genre
  labels are locale keys; the Spanish values use Mexican usage (for example Suspenso for Thriller and Del oeste for Western) and are
  for the owner to confirm.
- **Rationale**: about 40 strings do not justify an i18n library. The type check is the
  constitution's locale completeness gate (Principle III).
- **Alternatives considered**: i18next or FormatJS (pluralization and ICU formats aren't needed
  yet, and they add bundle weight).

## R8. Device memory (FR-005, FR-003, FR-020)

- **Decision**: `localStorage` holds two keys, the last starting language and a map of movie ID
  to when it was last shown, both versioned (`ntwic.v1.*`). If storage is unavailable (some
  private-browsing modes), the game runs without memory instead of failing.
- **Rationale**: it's the smallest store that survives reloads, and nothing leaves the device.
- **Alternatives considered**: IndexedDB (more than needed); cookies (sent with every request,
  for no benefit).

## R9. Testing

- **Decision**:
  - Vitest 5 for unit tests: normalization, choice building, dealing, storage and locale
    completeness.
  - Playwright 1.66 with `@axe-core/playwright` 4.14 for end-to-end tests against the production
    build, on desktop Chromium and a mobile WebKit portrait profile.
  - End-to-end coverage: a keyboard-only round, language memory, ignored double taps, `lang`
    attributes, an axe scan of every screen, and a check that the built files contain no title
    from a non-approved record (FR-013).
- **Rationale**: this covers each FR with an automated test except the human-judged success
  criteria (SC-001, SC-002, SC-005 to SC-008), which the quickstart covers by hand.
- **Alternatives considered**: Cypress (slower and no WebKit); testing logic only (would miss
  focus and accessibility regressions).

## R10. Performance (SC-003)

- **Decision**: a bundle budget enforced in CI: the main JS, including the catalog, must stay
  at or under 50 KB gzipped. Use system fonts only. Load no images in step 1. Confirm by hand
  with a Lighthouse mobile run (simulated mid-range phone on 4G), target first question under
  3 s.
- **Rationale**: a static page under 50 KB loads in well under 3 s on 4G. A size budget catches
  regressions more reliably than timing tests in CI.
- **Alternatives considered**: Lighthouse CI on every push (flaky timing on shared runners for
  little added safety at this size).

## R11. Hosting, CI and secrets

- **Decision**: GitHub Actions, in this order: gitleaks secret scan, then `npm run catalog`
  (release check, which writes `src/generated/`), then unit tests, then `build`, then end-to-end
  tests, then the size budget, then deploy to GitHub Pages. `src/generated/` is git-ignored, so
  the catalog step has to come first: TypeScript, Vitest and Vite all import its output. Locally,
  `predev` and `pretest` build the test catalog (`catalog:fixture`), and `prebuild` builds the
  real one, so development and tests never depend on the owner's catalog being ready. Deploy runs only on `main`, and only if every earlier step passes.
  Locally, a pre-push hook runs gitleaks when it is installed, to meet the constitution's "before
  pushing" wording.
- **Rationale**: the release check gates players directly (FR-014), and the public repo needs a
  secret scan even though step 1 has no secrets.
- **Turning on Pages** (Settings → Pages → source "GitHub Actions") is a one-time step that
  changes the public site. It is left to implement time, with the owner's confirmation.
- **Alternatives considered**: deploying from a `gh-pages` branch (keeps built files in git
  history); Netlify or Cloudflare Pages (the PRD names GitHub Pages).

## R12. Working folder

- **Finding**: the repository sits inside a Google Drive synced folder. `node_modules/` (tens of
  thousands of files) and the build output would be synced to Drive and could slow both Drive
  and npm.
- **Decision**: add `node_modules/`, `dist/`, `src/generated/`, `test-results/` and
  `playwright-report/` to `.gitignore`. The quickstart recommends cloning to a non-synced folder
  for development, since GitHub now holds the history. This is the owner's call; nothing in the
  plan depends on it.
