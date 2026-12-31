# That's Not What It's Called

*¿Así le pusieron?* in Spanish.

A bilingual quiz about the titles American movies were released under in Mexico. You see a movie's
original English title and pick its Mexican title from four choices, or start in Spanish and pick
the original. After each answer a reveal card shows the original, Mexican and Spain titles and
explains every wrong choice. Classic is a round of 10 movies, easy to hard. Survival goes on until
you miss three. The daily challenge gives everyone the same 5 movies, once a day, with a result to
share that gives nothing away. Points, levels and 18 badges carry over between rounds. Players who choose a nickname appear on
two leaderboards: today's challenge and the week's Survival. Classic and Survival can be filtered by decade
and US age rating; filtered rounds don't count for leaderboards or personal bests. Each Classic or Survival round
has two hints that remove two wrong titles for half the points. Private groups, joined with a
link or a code, have the same leaderboards for their members only, who can also see each other's level, badges and bests
unless a player hides theirs.
The titles you missed stay on a list until you get them right. A recovery code
brings your progress to another device. Sound is off until you turn it on with the speaker button.
The look, light or dark, and the first language follow your device, and you can change both.
A menu on every screen leads to the game, the leaderboard, your progress and the rest. An unfinished round waits for you.

Play it: https://nsierraj.github.io/movie-title-game/

**Status**: live. The catalog has 211 movies.

## How it works

- **The page** (`src/`) is a static Preact app on GitHub Pages. It draws what the API sends and holds
  no movie titles or answers.
- **The API** (`server/`) is a Cloudflare Worker with a D1 database, on the free plan. It deals the
  questions, checks the answers and keeps the score. A right answer leaves the server only after the
  player has locked a choice.

**Privacy**: the server stores a random ID for the device, the player's answers and hints, scores, level,
badges, daily results and streak, any titles they report, and the nickname of anyone who joins the
leaderboards, which is public, optional and removable. For private groups it stores the group's name and members,
shown only to the group. It stores no real name, email, login or IP address.

## Commands

Requires Node 26 or later.

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies and enables the pre-push secret scan (`.githooks/`) |
| `npm run dev:api` | Runs the API with the 15-movie test catalog and a local database |
| `npm run dev` | Runs the page at a local URL; start `dev:api` first, in another terminal |
| `npm test` | Unit tests |
| `npm run test:worker` | API tests against a local database |
| `npm run test:e2e` | Browser tests on desktop Chromium and mobile WebKit (run `npx playwright install chromium webkit` once) |
| `npm run catalog` | Release check on `catalog/movies.yaml`; writes the playable catalog only if it passes |
| `npm run build` | Release check plus production build of the real catalog into `dist/` |
| `npm run build:fixture` | Production build of the test catalog (works before the real catalog exists) |
| `npm run preview` | Serves `dist/` |
| `npm run size` | Fails if the shipped JavaScript is over 50 KB gzipped, or if a movie title is in it |
| `npm run review` | The catalog review tool: opens a page on this computer to approve, edit or reject movies. Saves to `catalog/movies.yaml` |
| `npm run owner -- <command>` | The owner's tools: title reports, data export and deletion, the exit test, daily challenge stats, removing nicknames, managing groups. Add `--local` for the local database |
| `npm run catalog:import` | One-time import of the starter markdown into `catalog/movies.yaml` (done 2026-12-27; the source is in `docs/archive/`, and the import refuses to overwrite) |

## The catalog

`catalog/movies.yaml` is the source of truth. To change it:

1. Edit a record. Every title needs two sources before it can be approved.
2. Set `status` to `approved`, `draft` or `dropped`. Only approved records reach players.
3. Run `npm run catalog` until it reports 0 errors, then open a pull request. CI runs the same check
   and blocks the merge if it fails.

The checks (RC-01 to RC-13) are listed in
[contracts/release-check.md](specs/001-classic-mode-prototype/contracts/release-check.md), and
the record format in [contracts/catalog-schema.md](specs/001-classic-mode-prototype/contracts/catalog-schema.md).

## Language rule

The interface uses only American English (`en-US`) and Mexican Spanish (`es-MX`, addressing the
player as tú). Spain's real titles appear as game content, tagged `es-ES`, and are the only
Castilian text in the game.

## Deploying

`main` takes changes only through a pull request, and `verify` and `e2e` must pass before it can merge.
For a docs-only change, put `[skip ci]` in the merge message so the site doesn't redeploy. Don't put it
in the pull request's own commits: the required checks would never run, and the merge would stay blocked.

Every merge to `main` runs the checks, then deploys the API, then the page. The deploy jobs stay
skipped until the Cloudflare setup in
[quickstart.md](specs/002-progression-survival/quickstart.md#1-prerequisites) is done.

## Design documents

- Welcome screen: [spec](specs/015-welcome/spec.md), [plan](specs/015-welcome/plan.md),
  [tasks](specs/015-welcome/tasks.md)
- Progress in private groups: [spec](specs/014-group-progress/spec.md), [plan](specs/014-group-progress/plan.md),
  [tasks](specs/014-group-progress/tasks.md)
- Dark mode and device language: [spec](specs/013-dark-language/spec.md), [plan](specs/013-dark-language/plan.md),
  [tasks](specs/013-dark-language/tasks.md)
- Redesign, in three steps: [design](specs/012-redesign/design.md), [step 1, the menu](specs/012-redesign/step-1-menu.md),
  [step 2, the new look](specs/012-redesign/step-2-look.md),
  [step 3, Palomitas](specs/012-redesign/step-3-palomitas.md)
- Hints: [spec](specs/011-hints/spec.md), [plan](specs/011-hints/plan.md), [tasks](specs/011-hints/tasks.md),
  [quickstart](specs/011-hints/quickstart.md)
- Private groups: [spec](specs/010-family-groups/spec.md), [plan](specs/010-family-groups/plan.md),
  [tasks](specs/010-family-groups/tasks.md), [quickstart](specs/010-family-groups/quickstart.md)
- Recovery code: [spec](specs/007-recovery-code/spec.md), [plan](specs/007-recovery-code/plan.md),
  [tasks](specs/007-recovery-code/tasks.md), [quickstart](specs/007-recovery-code/quickstart.md)
- Catalog review tool: [spec](specs/009-review-tool/spec.md), [plan](specs/009-review-tool/plan.md),
  [tasks](specs/009-review-tool/tasks.md), [quickstart](specs/009-review-tool/quickstart.md)
- Sound: [spec](specs/008-sound/spec.md), [plan](specs/008-sound/plan.md),
  [tasks](specs/008-sound/tasks.md), [quickstart](specs/008-sound/quickstart.md)
- Titles I missed: [spec](specs/006-missed-titles/spec.md), [plan](specs/006-missed-titles/plan.md),
  [tasks](specs/006-missed-titles/tasks.md), [quickstart](specs/006-missed-titles/quickstart.md)
- Step 3, filters: [spec](specs/005-filters/spec.md), [plan](specs/005-filters/plan.md),
  [tasks](specs/005-filters/tasks.md), [quickstart](specs/005-filters/quickstart.md)
- Step 3, leaderboards: [spec](specs/004-leaderboards/spec.md), [plan](specs/004-leaderboards/plan.md),
  [tasks](specs/004-leaderboards/tasks.md), [quickstart](specs/004-leaderboards/quickstart.md)
- Step 3, daily challenge: [spec](specs/003-daily-challenge/spec.md), [plan](specs/003-daily-challenge/plan.md),
  [tasks](specs/003-daily-challenge/tasks.md), [quickstart](specs/003-daily-challenge/quickstart.md)
- Step 2: [spec](specs/002-progression-survival/spec.md), [plan](specs/002-progression-survival/plan.md),
  [tasks](specs/002-progression-survival/tasks.md), [quickstart](specs/002-progression-survival/quickstart.md),
  [API contract](specs/002-progression-survival/contracts/api.md)
- Step 1: [spec](specs/001-classic-mode-prototype/spec.md), [plan](specs/001-classic-mode-prototype/plan.md),
  [tasks](specs/001-classic-mode-prototype/tasks.md), [quickstart](specs/001-classic-mode-prototype/quickstart.md)
- Product requirements: [movie-title-game-prd.md](movie-title-game-prd.md)

## Development note

Work from a clone outside Google Drive or other synced folders. Syncing `node_modules/` and
`dist/` is slow and can corrupt builds.
