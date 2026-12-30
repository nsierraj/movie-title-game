# Implementation Plan: Hints

**Branch**: `011-hints` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Decisions

- **Stored on the question**: `round_question.hint_json` holds the positions removed, or NULL. How many hints are left is a
  count over the round, never stored.
- **One conditional update** spends the hint: only on the round's current question, unanswered, without a hint, while the
  round has any left. Repeats and requests at once then read the same row.
- **Points are halved when the answer is scored**, from the stored hint. A hint and an answer sent at the same moment can
  miss each other; the choice was already sent, so the hint told the player nothing.
- **A hint that can't be used answers `stale`**, which makes the page load the round again.
- **The page blocks answers while a hint is on its way**, so nobody pays for a hint they didn't see.

## Data

Migration `0007_hints.sql`: `ALTER TABLE round_question ADD COLUMN hint_json TEXT`. Config version 9:
`hints: { perRound, remove, pointsFactor }`.

## Constitution Check

| Principle | How this plan meets it | |
|---|---|---|
| I. Titles | Unchanged | ✅ |
| II. Fair questions | Questions are dealt as before; a hint only leaves out wrong titles | ✅ |
| III. Bilingual parity | Every string in both locale files | ✅ |
| IV. Server holds the answers | The server picks what to remove and halves the points; the no-leak test covers the reply | ✅ |
| V. Tunable | `hints` in `config/game.yaml` | ✅ |
| VI. Accessible, fast, free | Text and strikethrough, focus kept, no dependency | ✅ |
| VII. Prove before building | Moved into scope in PRD v1.12 by the owner | ✅ |

## Risks

| Risk | Response |
|---|---|
| The migration runs on live data | One nullable column. The migration test compares every earlier row; exports before and after |
| A page cached from before the release | It ignores the new fields and never asks for a hint |
