# Feature Specification: Titles I Missed

**Feature Branch**: `006-missed-titles`

**Created**: 2026-12-29

**Status**: Built; strings approved by the owner on 2026-12-29

**Input**: The "titles I missed" list, a should-have in PRD section 7.

## Clarifications

### Session 2026-12-29

- Q: When does a movie leave the list? → A: When the player next answers it right.
- Q: Where do players find it? → A: The full list opens from the progress screen, and the results show the movies
  missed in that round.

## Purpose

A wrong answer shows the right title once, and then it's gone. The list lets players go back to what they missed,
and see it shrink as they learn.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every title I still miss (Priority: P1)

From the progress screen, a player opens the list of movies whose latest answer was wrong. Each shows its original
title, Mexico's title and Spain's.

**Why this priority**: this is the feature.

**Independent Test**: miss two movies in a round, open the list and find both. Answer one right in a later round;
only the other is left.

**Acceptance Scenarios**:

1. **Given** a player missed movies, **When** they open the list, **Then** it shows those movies, latest miss first.
2. **Given** a movie on the list, **When** the player answers it right in any mode or starting language, **Then** it
   leaves the list.
3. **Given** a movie answered right before, **When** the player misses it, **Then** it goes on the list.
4. **Given** nothing on the list, **When** the player opens it, **Then** the game says so.
5. **Given** a player with rounds from before this release, **When** they first open the list, **Then** those misses
   are on it.

---

### User Story 2 - Review the round I just played (Priority: P2)

On the results of any mode, a player opens the movies missed in that round.

**Independent Test**: finish a round with three misses; the results offer those three, in the order they were asked.

**Acceptance Scenarios**:

1. **Given** a round with misses, **When** the results show, **Then** a closed section says how many there were and
   opens to show them.
2. **Given** a round without misses, **When** the results show, **Then** there is no such section.
3. **Given** a finished daily, **When** the player comes back to its result that day, **Then** the section is still
   there.

### Edge Cases

- A round left unfinished: its answered questions count, and its unanswered ones don't.
- A movie later removed from the catalog doesn't show.
- A lost connection shows the usual message and retries. A refused request says the list didn't load and offers to try again.
- A long list (up to 150 movies) scrolls and stays usable at 320 pixels.
- The list can help someone study during a round. That's accepted: it holds only answers the player already saw.

## Requirements *(mandatory)*

- **FR-001**: The list MUST hold every movie whose latest answer by this device was wrong, across all modes and both
  starting languages, filtered rounds included.
- **FR-002**: Each entry MUST show the original title, Mexico's title and Spain's, or say that Spain kept the original.
- **FR-003**: The list MUST be ordered by latest miss first and say how many movies it holds.
- **FR-004**: The full list MUST open from the progress screen, which MUST show its count.
- **FR-005**: The results of every mode MUST offer the movies missed in that round, in the order asked, closed at first
  so a picture of a daily result doesn't give titles away.
- **FR-006**: The backend MUST send only movies this device has already answered.
- **FR-007**: Shared results MUST stay as they are, without titles.
- **FR-008**: Answers from before this release MUST count.
- **FR-009**: The list MUST NOT change scores, XP, badges, streaks or leaderboards.
- **FR-010**: Everything MUST work in both languages, by keyboard and with a screen reader, at 320 pixels wide.

## Success Criteria *(mandatory)*

- **SC-001**: After any sequence of answers, the list equals the movies whose latest answer is wrong, in an automated
  test with random rounds.
- **SC-002**: The list appears within 1 second on 4G.
- **SC-003**: No automated accessibility violations on the list or the results.
- **SC-004**: No device can get a title it hasn't already answered, shown by an automated test.

## Out of Scope

A practice round made of missed movies, clearing the list by hand, and moving it to another device.

## Assumptions

- The game already stores every answer, so no stored data changes and no backup is needed for the release.
- The owner approves the English and Spanish text before it ships.
