# Data Model: Classic Mode Prototype (Build Step 1)

**Date**: 2026-12-27 | **Plan**: [plan.md](./plan.md) | **Contracts**: [contracts/](./contracts/)

Field-level formats live in the contracts. This file describes the entities, how they relate, the
validation rules and the state changes.

## Overview

```text
catalog/movies.yaml ──(build-catalog: validate + release check)──▶ src/generated/catalog.json
   MovieRecord[] (all statuses)                                    PlayableMovie[] (approved only)
                                                                          │
config/game.yaml ──(build-catalog: validate)──▶ src/generated/config.json │
                                                                          ▼
                     DeviceMemory ──▶ deal() ──▶ Round ── Question[10] ── Choice[4]
                          ▲                        │
                          └──── markShown ◀────────┘
```

## MovieRecord (source data, `catalog/movies.yaml`)

One movie as the owner maintains it. The format is in
[catalog-schema.md](./contracts/catalog-schema.md).

| Field | Meaning |
|---|---|
| `id` | Stable slug, `<original-title>-<year>`, such as `home-alone-1990`. Unique. Never reused. |
| `status` | `draft`, `approved` or `dropped`. Only `approved` reaches players. |
| `year`, `genre`, `rating`, `difficulty` | Prompt and dealing data. Genre is a locale key. Rating is stored for step 3 filters and not shown. |
| `titles.original` / `titles.mexico` | The prompt and correct answer, depending on the starting language. |
| `titles.spain` | Spain's title, or `null` if Spain kept the original. Shown on the reveal card even when no Spain choice is used. |
| `alsoValid.en` / `alsoValid.es` | Titles that are correct or arguably correct, so they can never be wrong choices. For example *Rápidos y furiosos*, *Algunos prefieren quemarse*, *El lado luminoso de la vida*, *Alone at Home*. |
| `startEn` / `startEs` | The four wrong-answer options for each starting language: `similar`, `literal`, `spain`, `invented`. Each can be `null`. |
| `pinned` | Optional list of source types that must always be used (Eternal Sunshine: `literal`, `invented`). |
| `sources` | At least two `{label, url}` entries backing the Mexican title. Required for `approved`. |
| `notes` | Free text for the owner. Never shipped. |
| `tmdbId` | Optional; `null` in step 1. |

**Validation (errors block the build):**

- `id` is unique and matches the slug pattern.
- `approved` records have at least 2 sources (Principle I).
- The Spain option in `startEn` / `startEs` is `null` whenever `titles.spain` is `null` or matches
  `titles.mexico`.
- Every rule in [release-check.md](./contracts/release-check.md) passes in both starting languages.
- At least 10 records are `approved`.

**Status changes:**

```text
draft ──owner approves──▶ approved
draft ──owner drops────▶ dropped
approved ──owner edits or reported error──▶ draft   (pulled from the game at next deploy)
dropped ──owner reconsiders──▶ draft
```

Changing status is a YAML edit, then a push. The deploy pipeline re-runs the release check.

## PlayableMovie (generated, `src/generated/catalog.json`)

The only movie data the browser receives: `id`, `year`, `genre`, `difficulty`, `titles`,
`alsoValid`, `startEn`, `startEs`, `pinned`. It contains no `status`, `sources`, `notes` or
`rating`. Every entry is approved, because the build filters out everything else.

## GameConfig (`config/game.yaml` → `src/generated/config.json`)

The tunable values for step 1 (Principle V). The format is in
[config-schema.md](./contracts/config-schema.md):

- Round length (10) and difficulty mix (easy 4, medium 4, hard 2).
- Choices per question (4).
- Which difficulty to borrow from when one runs short.
- Length-warning ratios (0.6 and 1.6).
- Minimum approved movies for release (10).

The scoring, combo, XP and badge keys are added in step 2.

## Choice (runtime)

| Field | Meaning |
|---|---|
| `text` | The title as displayed. |
| `lang` | The language of the other side from the starting language, used for the element's `lang` attribute. It is `en-US` when the player starts in Spanish and `es-MX` when they start in English. The exception is a choice whose types include `spain` when starting in English: that is Spain's real title, so it is `es-ES`. |
| `correct` | `true` for exactly one choice per question. |
| `types` | For wrong choices, one or more of `similar`, `literal`, `spain`, `invented`. Two types appear when duplicates were merged. Empty for the correct choice. |

## Question (runtime)

`movieId`, `startLanguage`, the prompt (title in the starting language, year and genre key), and
four `choices` in display order. A question has two states:

```text
open ──first tap / Enter on a choice──▶ locked(selectedIndex)
```

Once a question is locked, input on its choices is ignored (FR-010). The reveal card renders from
the locked state.

## Round (runtime, never stored)

`startLanguage`, 10 `questions`, the current index and the answers given. The round's states:

```text
start ─begin─▶ question[i].open ─answer─▶ question[i].locked (reveal) ─next─▶ question[i+1].open
                                                         └── after i = 9 ──▶ results(correctCount)
results ─play again─▶ start (same language) │ results ─change language─▶ start
```

A reload or close in any state other than results throws the round away (spec edge case).

## DeviceMemory (`localStorage`)

The format is in [device-storage.md](./contracts/device-storage.md).

- `language`: the last starting language, `en` or `es`.
- `seen`: a map from movie ID to the time it was last shown.

Movie IDs that no longer exist in the catalog are pruned on load. If storage cannot be used, the
game falls back to in-memory values for the session.
