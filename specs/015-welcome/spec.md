# Feature Specification: Welcome screen with a nickname

**Feature Branch**: `015-welcome`

**Created**: 2026-12-31

**Status**: Built; design, look and strings approved by the owner on 2026-12-31

**Input**: "Offer to create the nickname and be in the leaderboard from the beginning of a new user."

## Clarifications

### Session 2026-12-31

- Q: How is the nickname offered? → A: On a welcome screen before the first play, with a clear way to skip.
- Q: What does the leaderboard show before the first score? → A: Nothing. It stays a list of results, and the game
  says what to finish to appear.
- Q: And if they skip? → A: The offer after the first daily or Survival score stays, as before.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Join before playing (Priority: P1)

A new player opens the game, types a nickname, and their first daily or Survival score is already on the leaderboard.

**Acceptance Scenarios**:

1. **Given** a new player, **When** the game opens, **Then** the welcome screen shows, with no flash of the start screen.
2. **Given** an allowed nickname, **When** they confirm, **Then** the start screen says which rounds put them on the board.
3. **Given** a nickname that is taken or not allowed, **When** they confirm, **Then** the game says why and they can retry.

### User Story 2 - Just play (Priority: P1)

1. **Given** the welcome screen, **When** they skip it or use the menu, **Then** the game opens and never shows it again.
2. **Given** they skipped, **When** their first daily or Survival run ends, **Then** the results offer the leaderboard.

### Edge Cases

- A reload before answering: the welcome screen again.
- A player from before this feature: never sees it, with or without a nickname.
- An invite link: the invite first, as it asks for a nickname itself. Turning it down leads to the welcome screen.
- A player with a recovery code: a link goes straight to its form.
- The owner deletes a player or resets the database: that browser's next visit starts with the welcome screen.
- Skipping while the nickname waits for the connection: no nickname is saved.

## Requirements *(mandatory)*

- **FR-001**: The welcome screen MUST show only to a player new to this browser, until answered.
- **FR-002**: It MUST offer the language choice and the nickname form, with 004's rules and its privacy note.
- **FR-003**: A saved nickname MUST count from the first daily or Survival score, with nothing else to do.
- **FR-004**: The boards MUST NOT list a player without a result.
- **FR-005**: Skipping MUST take one tap and limit nothing.
- **FR-006**: Skipping it MUST NOT count as declining the offer on the results.
- **FR-007**: It MUST lead to the recovery form in one tap.
- **FR-008**: An invite MUST open before it.
- **FR-009**: A browser whose player the server no longer has MUST show it, as to a new player. Its settings stay.

## Success Criteria *(mandatory)*

- **SC-001**: No automated accessibility violations in either look and language, and nothing cut off at 320 px.
- **SC-002**: The page stays within its 50 KB budget.

## Assumptions

- Nothing on the server or in the database changes, so the release needs no backup.
