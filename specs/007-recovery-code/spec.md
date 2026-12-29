# Feature Specification: Recovery Code

**Feature Branch**: `007-recovery-code`

**Created**: 2026-12-29

**Status**: Built; strings approved by the owner on 2026-12-29

**Input**: The recovery code, a should-have in PRD section 7 and "first in line after the must-haves" (section 9).

## Clarifications

### Session 2026-12-29

- Q: What happens to the first phone when the code is used on a second one? → A: Both keep working, as the same player.
- Q: What if the second phone has progress of its own? → A: Show what it would lose, ask, then replace it.
- Q: How long does a code work? → A: Until the player gets a new one, which cancels it.

## Purpose

Progress belongs to one browser. A new phone or a cleared browser wipes XP, badges, streak and nickname. A code the
player saves brings them back, without an email or a login.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get my progress back (Priority: P1)

A player gets a code from the progress screen and saves it. On another phone, or after clearing the browser, they enter
it and go on as the same player.

**Why this priority**: this is the feature.

**Independent Test**: earn a badge, choose a nickname and get a code. Enter it in a second browser; level, badges, bests,
nickname, streak and missed titles are all there, and the first browser still works.

**Acceptance Scenarios**:

1. **Given** a player who finished a round, **When** they ask for a code, **Then** they see it, can copy it, and read that
   anyone who has it can play as them.
2. **Given** a player who already has a code, **When** they ask to see it on any of their devices, **Then** it's the same one.
3. **Given** a device without progress, **When** a valid code is entered, **Then** it shows the recovered progress at once.
4. **Given** two devices with the same player, **When** one plays, **Then** the other shows the new progress the next time it
   opens the game, and the daily can be played once between them.
5. **Given** a wrong code, **When** it's entered, **Then** the game says it doesn't work and nothing changes.

---

### User Story 2 - Don't lose what this phone has (Priority: P2)

Someone enters a code on a phone that has its own progress. The game shows what would be lost and asks first.

**Independent Test**: finish a round in a second browser, enter the code, cancel, and confirm nothing changed. Enter it
again and accept; the recovered progress replaces the other.

**Acceptance Scenarios**:

1. **Given** a device with progress, **When** a valid code is entered, **Then** the game shows that device's level, number of
   badges and nickname, and asks before replacing them.
2. **Given** that question, **When** the player cancels, **Then** nothing changes.
3. **Given** the replaced progress has its own code, **When** that code is entered later, **Then** it comes back.
4. **Given** the replaced progress has no code, **When** the player accepts, **Then** its nickname leaves the leaderboards and
   is free again.

---

### User Story 3 - Replace a code (Priority: P3)

A player whose code was seen by someone else gets a new one, and the old one stops working.

**Independent Test**: get a new code and enter the old one in another browser; it's refused, and the new one works.

**Acceptance Scenarios**:

1. **Given** a player with a code, **When** they ask for a new one and confirm, **Then** the old one stops working at once.
2. **Given** a device already playing as this player, **When** the code is replaced, **Then** that device stays connected, and
   the question before replacing says so.

### Edge Cases

- A code typed in lower case, or with spaces or without dashes, works.
- A code entered on a device that already is that player: the game says so and nothing changes.
- A round open on one device: opening the game on the other goes on with it. If both answer, the first answer counts.
- A lost connection while entering a code: a repeat has the same result and loses nothing.
- Many wrong codes from one device: the game asks to try again tomorrow.
- A player blocked from the leaderboards stays blocked on every device.
- A code no one saved can't be recovered. The owner has no way to check who is asking.

## Requirements *(mandatory)*

- **FR-001**: A player with at least one finished round MUST be able to get a code from the progress screen.
- **FR-002**: Each player MUST have at most one working code, made at random and impractical to guess.
- **FR-003**: Codes MUST be easy to copy by hand: short groups, no characters that look alike, and no words.
- **FR-004**: Entering a code MUST give the device the whole player: XP, level, badges, bests, streak, nickname, daily
  attempts, missed titles and any open round.
- **FR-005**: The first device MUST keep working.
- **FR-006**: Entering a code MUST be offered on the progress screen, and on the start screen while the device has no finished
  round.
- **FR-007**: Before replacing progress, the game MUST show what would be lost and ask.
- **FR-008**: Replaced progress with a code MUST stay recoverable. Without one, its nickname MUST leave the boards.
- **FR-009**: A new code MUST cancel the old one at once, after a confirmation.
- **FR-010**: Wrong codes MUST be limited per device and day, with the limit in the config file.
- **FR-011**: A wrong code MUST NOT reveal anything about any player. A right one shows nothing of the player until it's
  accepted.
- **FR-012**: Codes MUST never appear in web addresses, shared results or leaderboards.
- **FR-013**: The About text MUST say that a code is stored, what it does, and that whoever has it can play as that player.
- **FR-014**: Deleting a player's data MUST delete their code.
- **FR-015**: Everything MUST work in both languages, by keyboard and with a screen reader, at 320 pixels wide.

## Success Criteria *(mandatory)*

- **SC-001**: In an automated test, everything listed in FR-004 is the same on both devices after a recovery.
- **SC-002**: A player can enter a saved code and see their progress in under 1 minute.
- **SC-003**: Existing progress, answers, badges and nicknames are unchanged by the release, checked with exports before and
  after.
- **SC-004**: No automated accessibility violations on the new screens.

## Out of Scope

Combining two players, disconnecting another device, a list of connected devices, sending the code by email or message, and
QR codes.

## Assumptions

- The device ID already identifies the player, so two devices can share one.
- Sharing a code with someone lets them play as you. That's accepted for a family game, and the game says so.
- The release adds stored data, so the live database is backed up first.
- The owner approves the English and Spanish text before it ships.
