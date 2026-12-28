# Data Model: Progression and Survival (Build Step 2)

**Date**: 2026-12-27 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

Step 1 entities (MovieRecord, PlayableMovie, Choice, Question, GameConfig) are unchanged except
where noted. See [../001-classic-mode-prototype/data-model.md](../001-classic-mode-prototype/data-model.md).
Storage is Cloudflare D1 (SQLite). Times are ISO 8601 UTC strings. A "day" is a `YYYY-MM-DD` date
in `America/New_York` (research R9). The initial migration is `migrations/0001_step2.sql`.

## Device

The random identity that owns all progress (spec FR-003).

| Field | Type | Rules |
|---|---|---|
| `id` | TEXT PK | `crypto.randomUUID()`, made by the server |
| `created_at` | TEXT | set once |
| `last_seen_at` | TEXT | updated on each request that changes state |

Nothing about the device's IP address, browser or location is stored (research R13).

## Round

One Classic round or Survival run (spec Key Entities).

| Field | Type | Rules |
|---|---|---|
| `id` | TEXT PK | random UUID |
| `device_id` | TEXT FK → Device | indexed |
| `mode` | TEXT | `classic` or `survival` |
| `start_lang` | TEXT | `en` or `es` |
| `status` | TEXT | `active`, `finished`, `completed` (Survival ran out of movies) or `abandoned` |
| `config_version` | INTEGER | `config.version` when dealt, so old rounds stay explainable after a tuning change |
| `lives_left` | INTEGER NULL | Survival only; starts at `survival.lives` |
| `next_idx` | INTEGER | index of the question currently shown, counting from 0; moves forward on `next`. Not tied to how many are dealt: Classic deals all 10 up front, Survival one at a time |
| `score` | INTEGER | running total |
| `combo` | INTEGER | current run of right answers |
| `correct` | INTEGER | count of right answers |
| `xp_awarded` | INTEGER NULL | set when the round ends |
| `results_seen` | INTEGER | 0 or 1. Set to 1 the first time `POST /v1/session` returns this round's results to resume, so a reload shows them once |
| `started_at`, `ended_at` | TEXT | `ended_at` NULL while active |
| `day` | TEXT NULL | US Eastern day of `ended_at` |

**Rule**: at most one `active` round per device. Starting a new round sets the old one to `abandoned`
in the same batch (FR-022). Abandoned rounds award nothing and count toward nothing.

## RoundQuestion

One dealt question. It holds everything needed to score and reveal it, and is never sent whole
before the answer locks (research R5).

| Field | Type | Rules |
|---|---|---|
| `round_id` | TEXT FK | PK part 1 |
| `idx` | INTEGER | PK part 2, 0-based |
| `movie_id` | TEXT | an approved movie in the deployed catalog |
| `difficulty` | TEXT | as dealt; scoring uses this, not the current catalog |
| `choices_json` | TEXT | the four choices in display order: `{text, lang, correct, types[]}` |
| `titles_json` | TEXT | the original, Mexican and Spain titles as dealt, so the reveal never depends on the current catalog |
| `shown_at` | TEXT NULL | NULL until the question is first sent. Freshness reads only filled values (step 1 FR-003, now per device), so questions dealt but never shown in an abandoned round don't count as seen |

Classic deals all 10 questions when the round starts and sends them one at a time. Survival deals
each question when the previous one is answered, because difficulty depends on position and no
movie may repeat (FR-011).

## Answer

The locked pick for one question (research R6).

| Field | Type | Rules |
|---|---|---|
| `round_id`, `idx` | PK | `INSERT … ON CONFLICT DO NOTHING`: the first answer wins |
| `choice` | INTEGER | display position 0 to 3 |
| `correct` | INTEGER | 0 or 1 |
| `picked_types` | TEXT | JSON source types of the pick (empty when correct) |
| `points` | INTEGER | from `scoring.ts`, 0 when wrong |
| `combo_after` | INTEGER | combo including this answer |
| `answered_at` | TEXT | server time; also saved for step 3's tie-break |
| `ms` | INTEGER | `answered_at − shown_at`, in milliseconds |

## Progress

One row per device, updated in the same batch that ends a round (or confirms a report).

| Field | Type | Rules |
|---|---|---|
| `device_id` | TEXT PK | |
| `xp` | INTEGER | total; level is derived from it with `levels` config, never stored |
| `best_classic`, `best_survival` | INTEGER NULL | personal best per mode (FR-009); NULL until a round of that mode finishes |
| `rounds_finished` | INTEGER | both modes; *Maratón* |
| `spain_rejected` | INTEGER | questions with a Spain choice where the player picked something else; *No soy de Madrid* |
| `literal_picked` | INTEGER | picks whose types include `literal`; *Traductor traicionero* |
| `langs_finished` | TEXT | JSON set of starting languages with a finished round; *Doble función* |
| `last_day` | TEXT NULL | US Eastern day of the last finished round; *El regreso* |

## MovieCorrect

Distinct movies a device has answered right (*Cinéfilo*). PK `(device_id, movie_id)`, inserted
with `ON CONFLICT DO NOTHING`.

## PlayDay

Distinct days with a finished round, per device and mode. PK `(device_id, day, mode)` with a
`rounds` counter. It drives *Palomitas grandes* (Classic count on one day) and the SC-001 exit-test
query.

## BadgeAward

| Field | Type | Rules |
|---|---|---|
| `device_id`, `badge_id` | PK | a badge is awarded once per device (FR-016) |
| `round_id` | TEXT NULL | NULL for *Crítico de cine* |
| `awarded_at` | TEXT | |
| `announced` | INTEGER | 0 until the browser has shown it; badges earned outside a round are shown at the next visit |

## Report

| Field | Type | Rules |
|---|---|---|
| `id` | TEXT PK | short random ID the owner types into the scripts |
| `device_id`, `movie_id` | UNIQUE pair | one report per movie per device (FR-023) |
| `start_lang` | TEXT | |
| `created_at` | TEXT | |
| `status` | TEXT | `open`, `confirmed` or `dismissed` |
| `resolved_at` | TEXT NULL | |

Confirming a report sets the status and inserts the *Crítico de cine* award for its device with
`ON CONFLICT DO NOTHING`, in one batch (owner script, research R11).

## GameConfig (extended)

Adds `scoring`, `combo`, `xp`, `levels`, `survival`, `badges` and `limits`, and replaces
`release.minApproved` with `release.minPerDifficulty`. See
[contracts/config-schema.md](./contracts/config-schema.md).

## Derived values (pure functions in `src/game/`)

- `pointsFor(difficulty, comboAfter, config)` = `scoring.points[difficulty]` × the multiplier of the
  highest `combo` row whose `from` ≤ `comboAfter`. The result is rounded to a whole number, and
  wrong answers score 0.
- `levelFor(xp, config)`: level *n* needs `levels.costBase` × (1 + 2 + … + (n−1)) total XP, so
  level 10 needs 4,500. Returns `{level, name, xpIntoLevel, xpForNext}`. From level 10 up, the
  name stays level 10's, shown with its number.
- `xpFor(score, config)` = ⌊score ÷ `xp.scoreDivisor`⌋.
- `badgesEarned(before, round, after, config)` returns the new badge IDs for a finished round.
  `before` and `after` are Progress snapshots. A full test table is in
  [contracts/config-schema.md](./contracts/config-schema.md#badges).

## State changes

```text
Round: (none) --POST /rounds--> active --last answer (Classic) or 3rd miss (Survival)--> finished
                                  active --no unused movie left (Survival)--> completed
                                  active --POST /rounds while active--> abandoned
Report: open --owner confirm--> confirmed (+ film-critic badge)
        open --owner dismiss--> dismissed
BadgeAward: announced 0 --round results shown, or POST /me/announced--> 1
```

## Removed from the browser

- `src/generated/catalog.json` is no longer imported by browser code, so the leak test checks that
  no approved title is in `dist/`.
- `ntwic.v1.seen` is no longer written. Freshness moves to the server, per device. On first load
  the browser deletes the old key.
- `ntwic.v1.language` stays, and `ntwic.v1.device` is added (contracts/api.md).
- `ntwic.v1.resultsShown` holds the last round ID whose results the browser displayed, so a
  resumed `current.results` is shown only when the reply to `next` never arrived.
