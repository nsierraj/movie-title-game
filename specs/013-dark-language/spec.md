# Feature Specification: Dark mode and device language

**Feature Branch**: `013-dark-language`

**Created**: 2026-12-30

**Status**: In progress. Design approved by the owner on 2026-12-30; look and strings not yet.

**Input**: "Dark mode. Select the language automatically based on user's device." Seeing other players' progress, asked
for at the same time, is feature 014.

## Clarifications

### Session 2026-12-30

- Q: How is dark mode chosen? → A: Automatic, following the device, plus a choice of Automatic, Light or Dark in More.
- Q: Which language opens on a first visit? → A: English on a device set to English, Spanish on any other. This replaces
  "Spanish is the default on a first visit". A choice already made always wins.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play in the dark (Priority: P1)

Someone plays at night with their phone in dark mode, and the game is dark too, without touching anything.

**Independent Test**: with the device in dark mode, open every screen; all are dark and readable.

**Acceptance Scenarios**:

1. **Given** no choice made, **When** the device is dark, **Then** the game opens dark, with no light flash first.
2. **Given** no choice made, **When** the device changes while the game is open, **Then** the game changes with it.
3. **Given** Light or Dark chosen in More, **When** the device says otherwise or the page reloads, **Then** the choice stays.
4. **Given** a choice made, **When** the player picks Automatic, **Then** the game follows the device again.

### User Story 2 - Open in my language (Priority: P1)

A new player with a phone in English gets the game in English, and one with a phone in Spanish gets it in Spanish.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the device's first language is any English, **Then** the game opens in English.
2. **Given** a first visit, **When** it is Spanish or anything else, **Then** the game opens in Spanish.
3. **Given** a language chosen or a round played before, **When** the player returns, **Then** that language is used.

### Edge Cases

- A browser that blocks storage: the choice lasts until the page closes.
- A saved value that makes no sense: Automatic.
- English second in the device's list: Spanish, because only the first language counts.

## Requirements *(mandatory)*

- **FR-001**: The look MUST follow the device until the player chooses, including changes while the game is open.
- **FR-002**: More MUST offer Automatic, Light and Dark, usable by keyboard and named for screen readers.
- **FR-003**: The choice MUST be remembered in the browser. It isn't sent to the server or carried by a recovery code.
- **FR-004**: The right look MUST be in place before anything is drawn.
- **FR-005**: Text MUST meet WCAG AA contrast in both looks on every screen.
- **FR-006**: The language of a first visit MUST come from the device's first language, as in story 2.
- **FR-007**: The device's language MUST NOT replace a saved one.

## Success Criteria *(mandatory)*

- **SC-001**: No automated accessibility violations on any screen in either look.
- **SC-002**: With the game's code blocked, a dark device still shows a dark page.
- **SC-003**: The page stays within its 50 KB budget.

## Out of Scope

Other color themes, a schedule, and any third language.

## Assumptions

- Nothing on the server or in the database changes, so the release needs no backup.
- Link previews and the page title stay in Spanish until the game's code runs, as they are one static page.
