# Implementation Plan: Decade and Rating Filters

**Branch**: `005-filters` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

The page sends the chosen decades and ratings when a round starts. The Worker checks them, deals only matching
movies and stores the filter with the round. A stored filter keeps a round out of bests and boards. The session
response carries a table of counts, so the page shows matches without a request per tap.

## Technical Context

Same stack as before, no new dependency. One additive migration: a nullable column on `round`.
**Constraints**: $0 a month, 50 KB of JavaScript, no answer leaks. **Scale**: 90 to 150 movies.

## Constitution Check

| Principle | How this plan meets it | Before | After |
|---|---|---|---|
| I. Title accuracy | Only approved movies are dealt or counted | ✅ | ✅ |
| II. Fair questions | Choices are built as before | ✅ | ✅ |
| III. Bilingual parity | Every string in both locale files; the release check requires decade names in both | ✅ | ✅ |
| IV. Server holds the answers | The page gets counts per decade and rating, never titles. The question format is unchanged | ✅ | ✅ |
| V. Tunable | Decade groups and the minimum are in `config/game.yaml` | ✅ | ✅ |
| VI. Accessible, fast, free | Native checkboxes, live count, no request per tap | ✅ | ✅ |
| VII. Prove before building | Filters are part of PRD step 3 | ✅ | ✅ |
| Leaderboard integrity | Filtered rounds are excluded in the queries for bests, boards and the best-score badge | ✅ | ✅ |

## Order of work

1. Rules, config and release check. 2. Migration and API. 3. Screens. 4. Docs and full check. 5. Owner tasks.

## Risks

| Risk | Response |
|---|---|
| The migration runs on live data | It adds one nullable column; the migration test compares earlier rows |
| Rolling back the Worker | The old Worker ignores the column, and would then count filtered rounds. Fix forward |
| A query for bests or boards forgets the filter | Tests cover each place: progress, results, badge, board, winner |
| Remembered filters keep a player off the board | Shown on the start screen and on the results |
