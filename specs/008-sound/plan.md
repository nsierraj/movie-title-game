# Implementation Plan: Sound

**Branch**: `008-sound` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

One browser file, `src/audio/sound.ts`, holds the four sounds as short lists of notes and plays them with the Web Audio
API. The app asks for a sound when the server's reply to an answer or to "next" arrives. One button on three screens
turns it on and off, and the browser keeps the setting. The server and the database don't change.

## Decisions

- **Notes, not files.** Each note is a sine wave with a quiet overtone that fades out. Nothing to download or license.
- **Played on replies, not on screens.** A reload redraws the reveal or results without a reply, so nothing repeats.
- **No audio system until it's needed.** With sound off, the browser's audio is never started.
- **Every tap that leads to a sound wakes the audio first**, because browsers allow sound only from a tap, and phones put it
  to sleep in the background.
- **Late sounds are dropped.** If the browser takes over a second to allow a sound, its moment has passed.
- **Notes stay in code, not in `config/game.yaml`.** That file is for game balance.
- **Silent mode**: iPhones mute web audio with the silent switch and mix it with other audio by default. The game leaves
  that alone.

## Constitution Check

| Principle | How this plan meets it | |
|---|---|---|
| I, II. Titles and questions | Unchanged | ✅ |
| III. Bilingual parity | The button's name is in both locale files | ✅ |
| IV. Server holds the answers | The sound follows the reveal the server sent; no new data | ✅ |
| V. Tunable | No balance values | ✅ |
| VI. Accessible, fast, free | A labelled toggle with a different icon for each state; no downloads; sound never carries meaning alone | ✅ |
| VII. Prove before building | A should-have of the PRD, chosen by the owner on 2026-12-29 | ✅ |

## Risks

| Risk | Response |
|---|---|
| Phone browsers differ on when sound is allowed | Wake on every tap, and the owner's phone check |
| The button crowds the question at 320 pixels | It sits beside the status line, checked by a browser test |
| The sounds are a matter of taste | The owner hears them before release |
