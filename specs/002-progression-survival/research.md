# Research: Progression and Survival (Build Step 2)

**Date**: 2026-12-27 | **Plan**: [plan.md](./plan.md)

Each item gives the decision, the reason for it, and the alternatives considered. Package versions
were checked against the npm registry on 2026-12-27. A throwaway project in the scratchpad confirmed
the backend toolchain works with the step 1 code style:
- wrangler 4.177 bundled a Worker that imports a shared module with an explicit `.ts` extension;
- `@cloudflare/vitest-plugin` 1.13 under Vitest 5.1 applied a D1 migration and ran the Worker;
- a second insert with the same key was ignored, so the duplicate-answer rule works;
- `Intl` in the Worker gave the right US Eastern day on the morning daylight saving began
  (2026-03-08).

## R1. Backend provider

- **Decision**: Cloudflare Workers for the API and Cloudflare D1, a SQLite database, for storage,
  both on the Workers Free plan. The owner chose this on 2026-12-27. The page itself stays on
  GitHub Pages.
- **Rationale**:
  - **Free and no card**: the Free plan needs no credit card. It allows 100,000 requests a day,
    and D1 allows 5 million rows read, 100,000 rows written and 5 GB stored
    ([Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
    [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)).
  - **Plenty of headroom**: a family round is about 25 requests and 40 row writes, so 5 players
    playing 10 rounds a day use under 2% of each allowance.
  - **No cold start**: Workers don't sleep when idle, which keeps SC-004 within reach.
  - **Full export**: `wrangler d1 export --remote` dumps all data to a `.sql` file, which meets
    the constitution's export rule.
  - **Same language**: Workers run TypeScript, so the server reuses `src/game/` unchanged.
- **Alternatives considered**:
  - **Supabase**: a Free project is paused after 7 days without database activity
    ([Supabase docs](https://supabase.com/docs/guides/platform/free-project-pausing)), so the game
    could be down when someone comes back within the 2-week exit window.
  - **Neon + Vercel**: two accounts, and Neon scales to zero, so the first request after a quiet
    period is slow.
  - **Firebase**: server-side functions need the paid Blaze plan.
  - **Render**: free instances sleep and take tens of seconds to wake.
- **Limit to know**: since 2026-09-01, D1 on the Free plan refuses queries once a daily limit is
  passed, until 00:00 UTC
  ([changelog](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)).
  See R13.

## R2. Code layout

- **Decision**: one repository and one `package.json`. The Worker lives in `server/`, with
  `wrangler.jsonc` and `migrations/` at the root. It imports the pure game logic from `src/game/`.
  The browser code in `src/ui/` and `src/api/` never imports `server/`.
- **Rationale**: one set of rules for dealing, choices and scoring, used by the release check, the
  server and the tests. The probe confirmed that wrangler bundles these imports.
- **Alternatives considered**: npm workspaces with separate packages (more config for one small
  service); copying the game logic into the Worker (two copies would drift).

## R3. Where the catalog lives

- **Decision**: `scripts/build-catalog.ts` still runs the release check and writes
  `src/generated/catalog.json`. Only the Worker imports it. The browser build no longer includes
  the catalog at all. The browser gets only what the API sends for the current question.
- **Rationale**: today's live bundle contains every answer (the deploy check found *Vaselina* in
  the JS). Constitution Principle IV forbids that once scores are recorded. At 40 movies, bundling
  the JSON into the Worker is simpler than loading it into D1, and every deploy is checked again.
- **Alternatives considered**: seeding movies into D1 (another sync step and more writes, for no
  gain at this size); a separate catalog endpoint (it would publish the answers).

## R4. Device identity

- **Decision**: the browser's first call, `POST /v1/session`, has no device ID. The server
  creates a random ID with `crypto.randomUUID()` and returns it. The browser keeps it in
  `localStorage` under `ntwic.v1.device` and sends it in the JSON body of every later request. No
  cookies and no custom headers.
- **Rationale**:
  - A server-made ID can't be chosen by the player.
  - A body field works across origins (the page on `github.io`, the API on `workers.dev`) without
    a CORS preflight (R12). Safari blocks the third-party cookies a cookie-based ID would need.
  - The ID acts like a password for that device's progress, so it is never shown on screen,
    logged in the browser console, or put in a URL.
- **Alternatives considered**: an ID made in the browser (a player could pick or copy anyone's);
  a cookie session (blocked across sites in Safari); a login (ruled out by the spec and PRD).

## R5. Keeping the answer hidden until it locks

- **Decision**: when a question is dealt, the server stores the full question: choices, which one
  is correct, and each wrong choice's source types. The browser gets only the prompt, the four
  choice texts in display order, and one language tag for all four: the answer language (`es-MX`
  for an English start, `en-US` for a Spanish start). Choices are identified by position 0 to 3.
  The answer response is the first to include the correct position, the source types, the Spain
  title, and each choice's real tag (`es-ES` for Spain's title).
- **Rationale**: this is the constitution's no-leak gate. Sending each choice's own tag before the
  lock would mark Spain's title as `es-ES`. Anyone reading the page could rule it out, and screen
  readers would audibly switch voice on it. That would break spec FR-001, which forbids revealing
  any choice's source type early. So until the lock, a Spain title is read with Mexican Spanish
  pronunciation, a deliberate exception to step 1's FR-018. The Worker tests assert the exact keys
  of every pre-lock response and that all four choices share one tag.
- **Alternatives considered**: sending an encrypted or hashed answer (still breakable, and it adds
  keys).

## R6. Answers count exactly once

- **Decision**: answers are stored with the primary key `(round_id, idx)` and written with
  `INSERT … ON CONFLICT DO NOTHING`. If the insert does nothing, the server returns the answer it
  already stored. Scoring and progress updates run in the same D1 batch, which is one transaction.
- **Rationale**: a retry after a dropped connection, a double tap or a second tab all end up with
  the first answer. The probe showed a second insert with the same key is ignored. This is what
  FR-021's "exactly once" rests on.
- **Alternatives considered**: client request IDs (more state, same result); a separate lock
  table (unnecessary with a primary key).

## R7. Scoring, levels and badges as pure functions

- **Decision**: new pure modules in `src/game/`:
  - `scoring.ts`: points per answer and the combo;
  - `progress.ts`: XP, level from total XP, and personal best;
  - `badges.ts`: which badges a finished round or a confirmed report earns.

  All three read their values from config. The server calls them inside the answer and round-end
  transaction.
- **Rationale**:
  - They can be tested without a database, including the 2,825 and 950 maximums, both computed
    from config.
  - Each badge gets a test that earns it and one that just misses it (SC-003).
  - The server stays a thin layer over storage.
- **Alternatives considered**: computing in SQL (hard to test and to tune).

## R8. Config for step 2

- **Decision**: `config/game.yaml` gains these sections: `scoring`, `combo`, `xp`, `levels`,
  `survival`, `badges` and `limits`, plus `release.minPerDifficulty` in place of
  `release.minApproved`. The full layout is in [contracts/config-schema.md](./contracts/config-schema.md).
  - **Level names** live in the config with both languages, because Principle V names them as
    tunable.
  - **Badge names and conditions** live in the locale files under `badge.<id>.name` and
    `badge.<id>.condition`, because Principle III requires player-facing strings in locale
    resources. The config holds only each badge's ID and its numbers.
  - The locale completeness test also checks that every level has both names and every configured
    badge has its four strings.
- **Rationale**: this meets both principles without duplicating text.
- **Alternatives considered**: all names in locale files (Principle V names level names
  explicitly); all names in config (breaks the one-place-for-strings rule for badges).

## R9. "A day" for badges and the exit test

- **Decision**: day = the date in `America/New_York`, from
  `Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' })`. Each finished round records
  its day. *Palomitas grandes* counts Classic rounds finished on the same day. *El regreso* needs
  at least 14 days between finished rounds. SC-001 counts the distinct days per device.
- **Rationale**: the PRD sets US Eastern midnight for the daily challenge. Using the same boundary
  now avoids a second definition in step 3. The probe confirmed that the Worker supports this time
  zone. Tests cover both sides of a daylight saving change.

## R10. Lost connection and resuming

- **Decision**: the browser's API client times out after 8 s. It retries with growing waits of
  1, 2, 4 and 8 s, then every 10 s.
  - **While retrying**, a banner with `role="status"` says the connection was lost and is retrying
    (`net.offline`), and the question stays on screen.
  - **When it reconnects**, it sends the stored answer again; R6 makes that safe.
  - **On page load**, `POST /v1/session` returns the round in progress: the current question, or
    the reveal if the answer was already locked.
  - **Starting a new round** marks any round in progress as abandoned.
- **Rationale**: this meets FR-021 and FR-022 and constitution Principle VI with one retry loop.
  The server holds the state, so a reload can't lose or change anything.
- **Alternatives considered**: storing pending answers in `localStorage` (the server already knows
  whether the answer arrived; a reload re-asks the same question).

## R11. Owner tools without an admin endpoint

- **Decision**: owner actions are local scripts run with the owner's own `wrangler login`:
  - `npm run owner -- reports` lists open reports.
  - `npm run owner -- confirm <id>` and `npm run owner -- dismiss <id>` resolve one. Confirming
    also awards *Crítico de cine*.
  - `npm run owner -- delete-device <id>` deletes everything stored for one device.
  - `npm run owner -- export` writes a full `.sql` dump.
  - `npm run owner -- exit-test --since <date the link was sent>` reports SC-001.

  They call `wrangler d1 execute --remote` and `wrangler d1 export --remote`.
- **Rationale**: no admin route and no admin secret in the Worker, so there is nothing to attack.
  This is the simplest design under Principle VII, and it meets FR-024 and FR-028 without code
  changes. Note: `d1 export --remote` makes the database unavailable while it runs, so the owner
  exports at a quiet hour.
- **Alternatives considered**: an admin page protected by a secret (more code and a new attack
  surface); the Cloudflare dashboard's SQL console (works, but needs SQL typed by hand).

## R12. Cross-origin setup

- **Decision**: every call is a CORS "simple request": a `POST` with
  `Content-Type: text/plain;charset=UTF-8`, a JSON body, and no custom headers. The device ID goes
  in the body. The Worker sends `Access-Control-Allow-Origin` only for
  `https://nsierraj.github.io`, plus `http://localhost:*` when running locally. Startup is one call,
  `POST /v1/session`, which creates the device if needed and returns progress and any round to
  resume. A first visit reaches the first question in two requests: session, then round. Vite gets
  the API address at build time from `VITE_API_URL`.
- **Rationale**:
  - The page and the API are on different origins. A custom header or a JSON content type would
    trigger a preflight before each new URL, doubling the round trips on a phone over 4G.
  - Browsers cap how long they cache preflights, so relying on `Access-Control-Max-Age` doesn't
    help a first visit.
  - Merging device creation, progress and resume into one call removes two more round trips from
    the path that SC-004 measures.
- **Alternatives considered**: an `X-Device-Id` header with a long preflight cache (a preflight
  per URL on every first visit); separate `devices`, `me` and `current` endpoints (four
  sequential requests before the first question).

## R13. Abuse and the daily limits

- **Decision**: anyone with the URL can create device IDs and play, and with no login that can't
  be prevented. The plan adds two cheap checks:
  - at most `limits.roundsPerDevicePerDay` new rounds per device per day (default 100);
  - a 2 KB cap on request bodies.

  It stores nothing about IP addresses, not even a hash. The constitution and spec FR-028 limit
  stored data to the device ID, rounds, answers, progress, badges and reports.

  If D1's daily allowance runs out anyway, the API answers 503 with `{"error":"daily-limit"}`, and
  the game shows `net.dailyLimit` instead of retrying forever.
- **Rationale**: a family game faces low risk. Mass device creation is the remaining gap. If it
  ever happens, the next step is a limit enforced by Cloudflare itself that stores nothing in D1.
  What the Free plan offers for a `workers.dev` address has to be checked at that point; this plan
  doesn't count on it.

## R14. Installing to the home screen

- **Decision**:
  - a `manifest.webmanifest` with `name` "That's Not What It's Called" and `short_name`
    "Not Its Name";
  - `display: standalone`, `orientation: portrait`, and `start_url` and `scope` set to
    `/movie-title-game/`;
  - PNG icons at 192 and 512 px, a maskable icon, and a 180 px `apple-touch-icon` from the current
    "¿?" mark. *Since 2026-12-31 the icons show Palomitas on yellow (`scripts/make-icons.ts`).*

  No service worker, because offline play is out of scope.
- **Rationale**: this meets FR-027. Installability is checked by hand on an Android phone and an
  iPhone (US5 independent test), since automated install checks don't cover iOS.

## R15. Testing

- **Decision**: Vitest projects in one config:
  - **unit** (Node): the existing tests plus scoring, progress, badges and config.
  - **worker**: `@cloudflare/vitest-plugin`, using local D1 with the migrations applied. These
    tests cover the API contract, the no-leak keys, idempotent answers, resume, abandon, limits
    and the owner SQL.

  Playwright's webServer starts `wrangler dev` (fixture catalog, local D1) and `vite preview`
  (`VITE_API_URL` pointing at it). The deck seed is a Worker variable, `TEST_SEED_ENABLED`. It is
  set only by `wrangler dev --var TEST_SEED_ENABLED:1` in the local scripts and by the Vitest
  bindings, never in `wrangler.jsonc`, whose top-level `vars` would deploy to production. CI fails
  if `wrangler deploy --dry-run` lists the variable, because a seeded deal in production would make
  the answers predictable.
- **Rationale**: every rule is tested at the lowest level that can show it. End-to-end tests keep
  the step 1 coverage for keyboard, axe, `lang` tags and reloads, and add the offline banner using
  Playwright's offline mode.
- **Alternatives considered**: mocking D1 in Node (it would miss real SQL behavior such as
  `ON CONFLICT`).

## R16. Deploying

- **Decision**: CI runs in this order:
  1. **verify**: gitleaks, unit tests, worker tests, release check on the real catalog, build,
     size and end-to-end tests.
  2. **deploy-api**: `wrangler d1 migrations apply --remote`, then `wrangler deploy`.
  3. **deploy-pages**: build with `VITE_API_URL`, then upload to Pages.

  Each deploy job runs only on `main`, after the one before it. Deploying the API also needs
  `vars.API_ENABLED == 'true'`, and the two repo secrets `CLOUDFLARE_API_TOKEN` (a token limited
  to Workers and D1 editing) and `CLOUDFLARE_ACCOUNT_ID`.
- **Rationale**: the API always deploys before the page that depends on it. Until the owner sets
  up Cloudflare, the deploy jobs skip.

## R17. Growing the catalog to 40

- **Decision**: 20 new movies: 4 easy, 6 medium and 10 hard, which brings the catalog to 12, 14
  and 14.
  - **Drafting**: Claude drafts each one in the step 1 format, with two Mexico sources, wrong
    choices for both starting languages, `alsoValid` and the notes. TMDB is not used.
  - **Approval**: the owner approves each movie one at a time through AskUserQuestion, and it is
    then added to `catalog/movies.yaml` by hand.
  - **Timing**: the owner times the review (SC-009).
  - **Release check**: RC-02 becomes per difficulty, using `release.minPerDifficulty`.
  - **Fixture**: the fixture catalog stays small (15 movies). Fixture builds pass `--fixture`,
    which downgrades only the RC-02 shortfall to a warning and labels it as fixture-only.
- **Rationale**: hard movies are the shortage (4 of the 14 needed). With 14 hard, a 25-right
  Survival run with two misses needs 12 hard movies and has two to spare.
- **Alternatives considered**: a fixture with 40 movies (slow to maintain, and it tests nothing
  extra).

## R18. Proposed names (approved by the owner on 2026-12-28)

Drafts in American English and Mexican Spanish. The owner approved them all (T081). They live in [contracts/locale-keys.md](./contracts/locale-keys.md) and
[contracts/config-schema.md](./contracts/config-schema.md).

| Level | Spanish (es-MX) | English (en-US) |
|---|---|---|
| 1 | Palomero | Popcorn Seller |
| 2 | Taquillero | Ticket Seller |
| 3 | Acomodador | Usher |
| 4 | Proyeccionista | Projectionist |
| 5 | Extra | Extra |
| 6 | Doble de acción | Stunt Double |
| 7 | Guionista | Screenwriter |
| 8 | Actor de reparto | Supporting Actor |
| 9 | Estrella | Movie Star |
| 10 | Director | Director |

| Badge ID | Spanish name (PRD) | English name (proposed) |
|---|---|---|
| opening-night | Función de estreno | Opening Night |
| full-marquee | Cartelera llena | Full Marquee |
| double-feature | Doble función | Double Feature |
| hard-to-beat | Duro de vencer | Hard to Beat |
| not-a-scratch | Sin rasguños | Not a Scratch |
| not-from-madrid | No soy de Madrid | Not From Madrid |
| lost-in-translation | Traductor traicionero | Lost in Translation |
| movie-buff | Cinéfilo | Movie Buff |
| large-popcorn | Palomitas grandes | Large Popcorn |
| the-sequel | La secuela | The Sequel |
| the-return | El regreso | The Comeback |
| happy-ending | Final feliz | Happy Ending |
| marathon | Maratón | Movie Marathon |
| lost-both-ways | Ni en inglés ni en español | Lost in Both Languages |
| film-critic | Crítico de cine | Film Critic |
