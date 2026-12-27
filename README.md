# That's Not What It's Called

A bilingual quiz about the titles American movies were released under in Mexico. You see a movie's
original English title and pick its Mexican title from four choices, or start in Spanish and pick
the original. After each answer a reveal card shows the original, Mexican and Spain titles and
explains every wrong choice. A round is 10 movies, easy to hard. Nothing is sent anywhere: the game
remembers only your language and which movies you've seen, on your device.

Step 1 (this version) is Classic mode on a 20-movie starter catalog, a static site with no backend.

Play it: https://nsierraj.github.io/movie-title-game/

## Commands

Requires Node 26 or later.

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies and enables the pre-push secret scan (`.githooks/`) |
| `npm run dev` | Plays the 15-movie test catalog at a local URL |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests on desktop Chromium and mobile WebKit (run `npx playwright install chromium webkit` once) |
| `npm run catalog` | Release check on `catalog/movies.yaml`; writes the playable catalog only if it passes |
| `npm run build` | Release check plus production build of the real catalog into `dist/` |
| `npm run build:fixture` | Production build of the test catalog (works before the real catalog exists) |
| `npm run preview` | Serves `dist/` |
| `npm run size` | Fails if the shipped JavaScript is over 50 KB gzipped |
| `npm run catalog:import` | One-time import of the starter markdown into `catalog/movies.yaml` (done 2026-12-27; the source is in `docs/archive/`, and the import refuses to overwrite) |

## The catalog

`catalog/movies.yaml` is the source of truth. To change it:

1. Edit a record. Every title needs two sources before it can be approved.
2. Set `status` to `approved`, `draft` or `dropped`. Only approved records reach players.
3. Run `npm run catalog` until it reports 0 errors, then push. CI runs the same check on every
   pull request and blocks the deploy if it fails.

The checks (RC-01 to RC-11) are listed in
[contracts/release-check.md](specs/001-classic-mode-prototype/contracts/release-check.md), and
the record format in [contracts/catalog-schema.md](specs/001-classic-mode-prototype/contracts/catalog-schema.md).

## Language rule

The interface uses only American English (`en-US`) and Mexican Spanish (`es-MX`, addressing the
player as tú). Spain's real titles appear as game content, tagged `es-ES`, and are the only
Castilian text in the game.

## Design documents

- Spec: [specs/001-classic-mode-prototype/spec.md](specs/001-classic-mode-prototype/spec.md)
- Plan and tasks: [plan.md](specs/001-classic-mode-prototype/plan.md),
  [tasks.md](specs/001-classic-mode-prototype/tasks.md)
- How to validate: [quickstart.md](specs/001-classic-mode-prototype/quickstart.md)
- Product requirements: [movie-title-game-prd.md](movie-title-game-prd.md)

## Development note

Work from a clone outside Google Drive or other synced folders. Syncing `node_modules/` and
`dist/` is slow and can corrupt builds.
