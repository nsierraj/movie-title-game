# Implementation Plan: Recovery Code

**Branch**: `007-recovery-code` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

The device ID already is the player, so a code only has to lead a second browser to it. The server keeps one random
code per player. Entering it returns that player's device ID, which the browser stores in place of its own. No progress
is copied, so nothing can be doubled or lost on the way.

## Decisions

- **Code**: 12 characters from 22 (no vowels, no look-alikes), about 53 bits, shown as `XXXX-XXXX-XXXX`. Wrong codes are
  limited per device and day; the length is what stops someone who makes new devices.
- **Stored readable**, not hashed, so every connected device can show it again. The table beside it already holds the
  device IDs, which give the same access, so a hash would protect nothing more. Exports stay private, as before.
- **Safe to repeat**: replacing a code names the code being replaced, so a retry can't replace the new one. Entering a
  code twice returns the same player.
- **Replaced progress** stays in the database. If it has no code, nobody can return to it, so its nickname is freed.
- **After a recovery** the browser starts a new session and stays on the progress screen. Going back opens a round left open.

## Constitution Check

| Principle | How this plan meets it | |
|---|---|---|
| I, II. Titles and questions | Unchanged | ✅ |
| III. Bilingual parity | Every string in both locale files | ✅ |
| IV. Server holds the answers | Question format unchanged; a recovered open round comes through the session as usual | ✅ |
| V. Tunable | `limits.codeTriesPerDay` in `config/game.yaml` | ✅ |
| VI. Accessible, fast, free | Labelled form, focus kept, no new dependency | ✅ |
| VII. Prove before building | A should-have of the PRD, chosen by the owner | ✅ |
| Privacy | Stores a random code only; the About text says so; deleting a device deletes its code | ✅ |

## Risks

| Risk | Response |
|---|---|
| The migration runs on live data | It only adds two tables; the migration test compares every earlier row; exports before and after |
| Someone sees a code | They can play as that player. The screen says so, and the code can be replaced |
| A replaced code leaves old devices connected | Said before replacing; disconnecting devices is out of scope |
