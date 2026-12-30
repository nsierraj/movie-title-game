# Feature Specification: Catalog Review Tool

**Feature Branch**: `009-review-tool`

**Created**: 2026-12-30

**Status**: Built; checked by the owner on 2026-12-30

**Input**: PRD F9, "You can approve, edit or reject a record without touching code". The last must-have not built.

## Clarifications

### Session 2026-12-30

- Q: Where does it run? → A: On the owner's Mac only.
- Q: What happens after a review? → A: Decisions are saved in the movie file. The release stays a separate step, through a
  pull request.
- Q: What can the owner do? → A: Approve, edit and reject. New movies still arrive as researched drafts.

## Purpose

Every movie needs the owner's approval, and today that happens in a conversation or by editing a long file by hand. The
tool shows one movie at a time with everything needed to decide, and saves the decision.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Decide on drafts (Priority: P1)

The owner opens the tool after a batch of new movies was researched, goes through the drafts one by one, and approves or
rejects each.

**Why this priority**: it's the slowest step in growing the catalog.

**Independent Test**: with three drafts in a test catalog, approve one, reject one and skip one. The file has the two
decisions, the third is still a draft, and nothing else in the file changed.

**Acceptance Scenarios**:

1. **Given** drafts, **When** the tool opens, **Then** it lists them first and says how many are left.
2. **Given** a draft, **When** the owner opens it, **Then** they see its titles, year, genre, rating, difficulty, notes, links
   to its sources, and both questions as a player would see them, with the right answer and the type of each wrong choice.
3. **Given** a draft that passes every check, **When** the owner approves it, **Then** it's saved as approved and the next
   draft opens.
4. **Given** a draft that fails a check, **When** the owner looks at it, **Then** the problem is explained in plain words and
   approving isn't possible until it's fixed.
5. **Given** a draft, **When** the owner rejects it, **Then** it's kept in the file as dropped, so it isn't researched again.

---

### User Story 2 - Fix a movie (Priority: P1)

A player reports a wrong title, or the owner sees a weak wrong choice. They find the movie, change the text and save.

**Independent Test**: change an approved movie's Mexican title and one wrong choice. The questions shown update before
saving, and after saving only those lines of the file differ.

**Acceptance Scenarios**:

1. **Given** the list, **When** the owner types part of any title, **Then** the matching movies show, with or without accents.
2. **Given** a movie, **When** a field is changed, **Then** the checks and both questions update before saving.
3. **Given** an approved movie with a change that fails a check, **When** the owner tries to save, **Then** it's refused and
   the reason is shown.
4. **Given** unsaved changes, **When** the owner leaves the movie, **Then** the tool asks first.

---

### User Story 3 - Know whether the catalog can be released (Priority: P2)

The owner sees what a decision does to the whole catalog. The game needs at least 60 easy, 60 medium and 30 hard movies,
and has exactly that many today, so removing one blocks the next release until another replaces it.

**Independent Test**: reject an approved movie; the tool says first which minimum it breaks, and after confirming, shows
that the catalog can't be released and why.

**Acceptance Scenarios**:

1. **Given** the list, **When** it's open, **Then** it shows the approved movies per difficulty against the minimum, and
   whether the catalog can be released.
2. **Given** a change that would break a minimum, **When** the owner makes it, **Then** the tool says so and asks first. It's
   allowed, because a wrong movie must be removable at once.
3. **Given** saved decisions, **When** the owner is done, **Then** the tool lists what changed since the last release, ready
   to be released.

### Edge Cases

- The file changed outside the tool while it was open: saving is refused and the tool offers to load it again.
- The file can't be read or has an error: the tool says where, and changes nothing.
- A decision made by mistake: an approved or dropped movie can go back to draft.
- A movie dropped after players answered it: their points and answers stay, as today.
- The tool is closed in the middle: saved decisions stay, and unsaved ones are lost.
- No drafts: the list opens on all movies.
- Another website open in the same browser can't read or change anything through the tool.

## Requirements *(mandatory)*

- **FR-001**: One command MUST open the tool, on this computer only and without internet, except for source links.
- **FR-002**: The owner MUST be able to approve, reject, return to draft, and edit every field but the ID.
- **FR-003**: The checks MUST be the release's own, not a copy, and MUST run before saving.
- **FR-004**: A movie MUST NOT be saved as approved while it fails a check about that movie, including two sources.
- **FR-005**: Only the owner's action in the tool may approve a movie. There is no way to approve several at once.
- **FR-006**: Saving MUST change only the edited movie in the file, and keep comments and the order of movies.
- **FR-007**: A failed or interrupted save MUST leave the file as it was.
- **FR-008**: The questions shown MUST be built by the game's own rules.
- **FR-009**: The tool MUST NOT be part of the public page, publish anything, or touch the live database.
- **FR-010**: It MUST accept changes only from its own page.
- **FR-011**: Everything MUST work by keyboard, and nothing may rely on color alone.

## Success Criteria *(mandatory)*

- **SC-001**: The owner decides on a draft in under 1 minute when nothing needs fixing. Step 2 took up to 3.6.
- **SC-002**: In automated tests, every rule that blocks a release also blocks approval or shows a warning in the tool.
- **SC-003**: In an automated test, saving one movie changes no other line of the file.
- **SC-004**: The public page's size and content don't change.
- **SC-005**: No automated accessibility violations.

## Out of Scope

Use from a phone, adding movies from scratch, researching titles, releasing from the tool, posters, difficulty suggested
from players' answers, and handling player reports, which stay in `npm run owner`.

## Assumptions

- The tool is for the owner alone, so its interface is in English only. Titles stay in their own languages.
- Git keeps the history of the file, so the tool needs no undo beyond returning a movie to draft.
- Nothing changes for players, so it can ship during the family playtest.
- PRD F9 is met by a tool on the owner's computer, because "without touching code" doesn't ask for a website.
