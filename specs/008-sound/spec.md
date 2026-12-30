# Feature Specification: Sound

**Feature Branch**: `008-sound`

**Created**: 2026-12-29

**Status**: Built; sounds and string approved by the owner on 2026-12-29

**Input**: Sound with a mute button, the last should-have in PRD section 7.

## Clarifications

### Session 2026-12-29

- Q: Is sound on or off at first? → A: Off, until the player turns it on.
- Q: Which moments have a sound? → A: Right answer, wrong answer, end of a round, and a new badge or level.
- Q: What are they like? → A: Soft chimes, made by the game's own code, with no audio files.

### Session 2026-12-30

- Q: An iPhone in silent mode mutes the game while its button shows sound on. What then? → A: Respect it, and show a hint.

## Purpose

Short sounds make a right answer feel better and a finished round feel finished. They're for players who want them:
nobody gets a surprise in a quiet room, and the game loses nothing without them.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play with sound (Priority: P1)

A player turns sound on and hears a short chime when an answer is revealed and when a round ends.

**Why this priority**: this is the feature.

**Independent Test**: turn sound on, play a Classic round with right and wrong answers, and hear a different sound for each
and one at the end.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the player plays a round without touching the sound button, **Then** nothing sounds.
2. **Given** sound is off, **When** the player turns it on, **Then** they hear a short sample at once.
3. **Given** sound is on, **When** an answer is revealed, **Then** a rising chime means right and a low, gentle one means
   wrong.
4. **Given** sound is on, **When** a round ends, **Then** one short flourish plays, and a fuller one if the round brought a
   new badge or level.

---

### User Story 2 - Mute it (Priority: P1)

Someone walks in, and the player silences the game with one tap without leaving the question.

**Independent Test**: turn sound off in the middle of a round; the next answers and the results are silent. Reload, and
it's still off.

**Acceptance Scenarios**:

1. **Given** sound is on, **When** the player taps the sound button on the start, question or results screen, **Then** any
   sound playing stops and none follow.
2. **Given** either setting, **When** the player reloads or comes back another day, **Then** the setting is the same.
3. **Given** a screen reader or a keyboard, **When** the player reaches the button, **Then** it says what it is and whether
   sound is on, in the language of the game.

### Edge Cases

- A reload that lands on a revealed answer or on results: nothing plays again.
- An answer that waits for the connection: the sound comes with the reveal, never before.
- A round that brings several badges and a level: one sound, not one for each.
- A quick player: a new sound replaces the one before; they never pile up.
- A browser that blocks sound or has none: the game goes on as if it were off, with no error.
- The first answer after a reload with sound on: it sounds, because the tap itself allows it.
- The phone's own volume and silent mode are respected; the game doesn't work around them.

## Requirements *(mandatory)*

- **FR-001**: Sound MUST be off until the player turns it on.
- **FR-002**: A sound button MUST be on the start, question and results screens, and work with one tap.
- **FR-003**: Its state MUST show by shape as well as color, and be announced by screen readers in both languages.
- **FR-004**: The setting MUST be remembered in the browser. It isn't sent to the server or carried by a recovery code.
- **FR-005**: There MUST be four sounds: right answer, wrong answer, end of a round, and end of a round with a new badge or
  level. Each lasts at most 1.5 seconds.
- **FR-006**: At most one sound MUST play at a time.
- **FR-007**: A sound MUST NOT play before the answer is locked and revealed, or tell anything the screen doesn't show.
- **FR-008**: Sounds MUST be the same in Classic, Survival and the daily.
- **FR-009**: A sound that fails MUST NOT delay or stop the game.
- **FR-010**: The game MUST NOT download audio files or use third-party sounds.
- **FR-011**: The button MUST fit at 320 pixels wide without hiding or moving the question's score line out of view.
- **FR-012**: On an iPhone, turning sound on MUST say that silent mode mutes it, because the page can't tell when it does.

## Success Criteria *(mandatory)*

- **SC-001**: In an automated test, a round with sound off starts no audio at all.
- **SC-002**: In an automated test, each of the four moments plays its own sound exactly once, and a reload plays none.
- **SC-003**: The page stays within its 50 KB budget.
- **SC-004**: No automated accessibility violations on the three screens, with sound on and off.
- **SC-005**: The owner listens to the four sounds on a phone and approves them before release.

## Out of Scope

Music, a volume control, vibration, sounds on ordinary buttons, a choice of sound styles, and different sounds per mode.

## Assumptions

- Nothing on the server or in the database changes, so the release needs no backup.
- The family playtest is running. With sound off at first, the game only changes by one button for those who ignore it.
- An iPhone in silent mode mutes the game. The owner confirmed it in Safari on 2026-12-30.
- The owner approves the English and Spanish text before it ships.
