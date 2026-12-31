# Contract: Screens, step 2 changes

Extends [../../001-classic-mode-prototype/contracts/ui-screens.md](../../001-classic-mode-prototype/contracts/ui-screens.md).
Step 1 rules still apply:
- focus moves to each new screen's heading or result line;
- every title carries its own `lang`;
- right and wrong are shown with ✓/✗ as well as color;
- the first input locks the answer;
- the layout is portrait-first;
- every string comes from the locale files.

## Welcome screen (015)

Before the start screen, once, for a new player: greeting, language, nickname, skip, and a way to the recovery code.
See [../../015-welcome/spec.md](../../015-welcome/spec.md).

## Start screen

- Order: tagline, level line (`start.level`, only after the first finished round), language picker
  (first visit: the device's, English or else Spanish, preselected, since 013; after that the saved choice), mode picker, Play, "Your progress", About.
- **Mode picker**: a radio group labeled `start.chooseMode` with two options, Classic and Survival,
  each with its one-line description. Classic is preselected the first time; after that the last
  mode used is preselected (`ntwic.v1.mode`).
- **Startup**: one call, `POST /v1/session`, before the start screen shows its level line. The
  start screen renders right away with the language and mode pickers, and the level line fills in
  when the call returns.
- **Play**: calls `POST /v1/rounds`. While waiting it shows `net.loading`. On failure it shows the
  matching `net.*` message.
- **Unannounced badges**: if the session's `me.unannounced` has any, a dismissible note shows
  `progress.newSinceLastTime` for each one, in a `role="status"` region, with a
  `progress.dismiss` button. Then the browser calls
  `POST /v1/me/announced`.
- **Resume**: if the session's `current` holds a question, reveal or results, the game opens
  straight on that screen instead of the start screen (FR-022).

## Question screen

- **Status bar** above the prompt, read in order:
  - progress: `question.progress` for Classic, `question.progressSurvival` for Survival;
  - `hud.score`;
  - `hud.combo`, shown only when the multiplier is above ×1;
  - in Survival, `hud.lives`: the text plus ♥ symbols with `aria-hidden="true"`, so the meaning
    never depends on color or symbols alone.
- **Choices**: before the lock, all four buttons carry the question's single `choicesLang` tag. A
  Spain title is retagged `es-ES` only on the reveal, so neither the markup nor a screen reader's
  voice gives it away (contracts/api.md). On the first input the buttons disable right away, and the answer is
  sent. Until the reveal arrives, the picked button shows a pending state, marked by
  `aria-busy="true"` on the group.

## Reveal card

- The result line (`reveal.correct` or `reveal.wrong`) is followed by `reveal.points` or
  `reveal.noPoints`, then `reveal.lifeLost` in Survival when a life was lost. The combo after this
  answer (`hud.combo`) shows when the multiplier is above ×1.
- The choice marks and source labels come from `RevealView` (unchanged from step 1).
- **Report button**: one tap calls `POST /v1/reports`. The `report-status` region
  (`role="status"`) then shows `reveal.reportSent` or `reveal.reportAlready`, and the button
  disables. The share sheet and clipboard fallback are removed.
- **Next**: calls `POST /v1/rounds/next`. On the last Classic question, or when `roundOver` is
  true, its label is `reveal.seeResults`.

## Results screen

- `h1`: `results.points`. Below it:
  - `results.right`;
  - `results.xp`;
  - the level line with a progress bar (`role="progressbar"` with `aria-valuenow`,
    `aria-valuemin`, `aria-valuemax` and `aria-valuetext` = `results.levelProgress`);
  - then `results.levelUp`, `results.newBest` or `results.best`, and one `results.newBadge` per
    new badge with its condition below it (spec US3), when they apply;
  - in Survival, `results.completed` when the run used every movie.
- **Buttons**: Play again (same mode and language), `results.change` (to the start screen),
  `results.progress`.
- Focus goes to the `h1`. Level-up and new badges are inside the focused region, so a screen
  reader reads them without extra announcements.

## Progress screen (new)

- `h1` `progress.title`, then the level line and progress bar (same as results), and both personal
  bests (`progress.noBest` when there isn't one).
- `h2` `progress.badges`, then a list of every badge in `config.badges` order. Each item has:
  - the badge name;
  - its condition;
  - `progress.earned` with ✓, or `progress.notEarned`;
  - `progress.count` until it is earned, when the badge counts a running total (rounds finished,
    Spain titles rejected, literal picks, different movies), for example "12 of 25" for
    `not-from-madrid`. Badges won in one round or one day show no count.

  Earned and not-earned badges differ by text and symbol, not only by color or opacity.
- A Back button returns to the screen it came from.

## Connection banner (all screens)

- A single `role="status"` region at the top of the page:
  - `net.offline` while retrying;
  - `net.back` for 3 seconds after reconnecting;
  - `net.dailyLimit`, `net.tooMany` or `net.error` when the request won't succeed by retrying.
- The question and the player's pick stay on screen while retrying (FR-021).

## About

- `about.body` replaces the step 1 text (spec FR-020). No TMDB notice, because step 2 uses no TMDB
  data.

## Install (FR-027)

- `index.html` links `manifest.webmanifest` and `apple-touch-icon`, and sets
  `theme-color` to `#2a2036` and `apple-mobile-web-app-title` to "Not Its Name", the iPhone label.
- When opened from the home screen, the layout matches the browser layout, in portrait, and the
  device ID is read from that context's storage.
