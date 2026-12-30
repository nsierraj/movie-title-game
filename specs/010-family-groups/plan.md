# Implementation Plan: Private Family Groups

**Branch**: `010-family-groups` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

Boards are already queries over finished rounds, so a group's board is the same query limited to its members. Groups add two
tables of names and memberships, one flag on the player for the public board, and three screens.

## Decisions

- **The manager is the longest-standing member**, worked out from the order people joined and never stored. The creator is
  first, so leaving, being deleted or being replaced by a recovery passes it on with no extra step.
- **Public is a flag on the player**, 1 for everyone who exists today. Closing a board, its winner and *Taquillazo* look only
  at public players. Turning it on counts as joining now, so nobody wins a board that already closed.
- **"Leave the leaderboards" keeps the nickname while the player is in a group**, and only turns the flag off.
- **The previous winner of a group** is worked out from the rounds of its current members, since nothing records it.
- **Invite**: 8 characters from the recovery alphabet, about 35 bits, with its own limit of wrong tries. The link carries it
  after `#`, which browsers don't send to GitHub Pages. It stays in the address until the player joins or says no, so a
  reload doesn't lose it.
- **Safe to repeat**: the browser picks a new group's ID, so a retry returns the same group. Joining twice changes nothing.
  Replacing an invite names the code being replaced. Removing a member who already left doesn't change the invite again.
- **Members are named by their membership number**, never by device ID.
- **Outsiders get one answer**, `group-gone`, whether a group exists or not.

## Constitution Check

| Principle | How this plan meets it | |
|---|---|---|
| I, II. Titles and questions | Unchanged | ✅ |
| III. Bilingual parity | Every string in both locale files; the invite can be read in either language | ✅ |
| IV. Server holds the answers | Question format unchanged; ranks come from the server | ✅ |
| V. Tunable | `groups` in `config/game.yaml` (version 8) | ✅ |
| VI. Accessible, fast, free | Native select and forms, focus kept, no new dependency | ✅ |
| VII. Prove before building | Moved into scope in PRD v1.11 by the owner | ✅ |
| Privacy | Allowed by version 1.3.0; group names pass the word filter; the owner can delete them; the About text says so | ✅ |

## Risks

| Risk | Response |
|---|---|
| A private player shows up in public | One place reads boards (`server/routes/board.ts`), and every call says which board it wants. Tests cover the board, its winner, the results and the badge |
| The migration runs on live data | Two new tables, one for wrong tries, and one column with a default. The migration test compares every earlier row; exports before and after |
| A page cached from before the release | It ignores the new fields, and its requests mean what they did |
| A link opened inside a chat app uses another browser | The invite shows the code to type in the usual one |
