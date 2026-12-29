# Implementation Plan: Titles I Missed

**Branch**: `006-missed-titles` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

One query over the stored answers finds the movies whose latest answer was wrong. A new API call returns them when
the progress screen opens. The results carry the misses of their own round. Both use the same closed-at-first list.

## Decisions

- **Computed, not stored.** Answers already hold everything, so there is no migration, and misses from before the
  release count. The query reads one device's own answers through existing indexes.
- **Its own call, not part of the session.** Most visits never open the progress screen, so the session stays as cheap
  as it is.
- **Titles come from the deployed catalog**, so a corrected title shows corrected, and a removed movie drops out.
- **Latest answer** means the latest `answered_at`, then the latest row.
- **A native `<details>`** opens and closes the list: keyboard and screen readers work without extra code.

## Constitution Check

| Principle | How this plan meets it | |
|---|---|---|
| I. Title accuracy | Titles come from the approved catalog | ✅ |
| II. Fair questions | Unchanged | ✅ |
| III. Bilingual parity | Every string in both locale files; each title carries its language tag | ✅ |
| IV. Server holds the answers | Only movies with a locked answer by this device are sent. The question format is unchanged | ✅ |
| V. Tunable | No balance values | ✅ |
| VI. Accessible, fast, free | Native control, one request when the progress screen opens | ✅ |
| VII. Prove before building | A should-have of the PRD, chosen by the owner on 2026-12-29 | ✅ |

## Risks

| Risk | Response |
|---|---|
| The query grows with each player's history | It reads one device's rows, and only when the progress screen opens |
| An open question's movie is already on the list | Accepted in the spec: the player has seen that answer before |
