# Implementation Plan: Leaderboards and Nicknames

**Branch**: `004-leaderboards` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

Add a daily board and a weekly Survival board for players who choose a nickname. Boards are queries over
finished rounds, not a second copy of the scores. The first request after a board closes records its
winner and awards *Taquillazo*, so no scheduled job is needed. One additive migration, three new routes, one
new screen.

## Technical Context

**Language/Version**: TypeScript 7.1 (erasable syntax), Node 26
**Primary Dependencies**: Preact 11, Cloudflare Workers, D1. No new dependency.
**Storage**: D1; migration `0003_leaderboards.sql` adds three tables and two indexes
**Testing**: Vitest `unit` and `worker`, Playwright with axe
**Target Platform**: GitHub Pages and a Cloudflare Worker
**Performance Goals**: a 200-player board in under 2 seconds on 4G; a new score visible within 5 seconds
**Constraints**: $0 a month, 50 KB of JavaScript, no answer or device ID leaks
**Scale/Scope**: a family now; correct at 200 players

## Constitution Check

| Principle | How this plan meets it | Before | After |
|---|---|---|---|
| I. Title accuracy | Catalog untouched | ✅ | ✅ |
| II. Fair questions | Questions untouched | ✅ | ✅ |
| III. Bilingual parity | Every string in both locale files; word filter covers both languages | ✅ | ✅ |
| IV. Server holds the answers | Scores, times and ranks come from stored rounds. The browser sends only a nickname | ✅ | ✅ |
| V. Tunable | Nickname limits and the 2-player minimum are in `config/game.yaml` | ✅ | ✅ |
| VI. Accessible, fast, free | A real table, keyboard form, "you" in words as well as color; no paid service | ✅ | ✅ |
| VII. Prove before building | Boards are in PRD step 3; the early start is recorded in PRD section 13 | ✅ | ✅ |
| Privacy | Nickname optional and removable; no other player's device ID is ever sent; About updated | ✅ | ✅ |

## Project Structure

```text
migrations/0003_leaderboards.sql   player, board, board_winner
src/game/board.ts                  weeks, ranking (pure)
src/game/nickname.ts               cleaning, length, uniqueness key (pure)
server/word-filter.ts              blocked words in both languages; never sent to the browser
server/routes/board.ts             view, settle, rank on the results screen
server/routes/nickname.ts          join, change, leave
src/ui/BoardScreen.tsx             the leaderboard screen
src/ui/NicknameForm.tsx            shared by the results and leaderboard screens
scripts/owner.ts, owner-sql.ts     nicknames, remove-nickname, unblock-device
```

## Order of work

1. Pure rules and config, tests first.
2. Migration, routes and Worker tests.
3. Owner tools.
4. Screens, strings and browser tests.
5. Docs and the full check.
6. Owner: approve strings, back up, merge, check on phones.

## Risks

| Risk | Response |
|---|---|
| The migration runs on live data | It only adds tables and indexes. The migration test checks that earlier rows survive |
| Rolling back the Worker | Safe: the old Worker ignores the new tables and an unknown badge |
| The filter blocks a real name, or misses an insult | Short words match only whole words; the owner can remove a name and edit the list |
| D1 free limits | A board reads joined players' runs for one day or week, through indexes |

## Complexity Tracking

Nothing to justify: no new service, framework or dependency.
