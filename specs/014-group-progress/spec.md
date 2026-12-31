# Feature Specification: Progress in private groups

**Feature Branch**: `014-group-progress`

**Created**: 2026-12-30

**Status**: In progress. Design approved by the owner on 2026-12-30; screens and strings not yet.

**Input**: "Allow to see other users' progress."

## Clarifications

### Session 2026-12-30

- Q: Who can see a player's progress? → A: Only people in a private group with them. Nothing new is public.
- Q: What do they see? → A: Level, earned badges, personal bests and daily streak. Never the titles missed.
- Q: Players joined when only scores were shared. How does it start? → A: On, with a one-time notice and a switch in More.
- Q: And those who haven't seen the notice? → A: Their group sees "not available yet" until they have.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See how someone in my group is doing (Priority: P1)

A player taps a name in their group, or on its leaderboard, and sees that person's progress.

**Acceptance Scenarios**:

1. **Given** two people in a group, **When** one taps the other's name in the member list or on the group's leaderboard,
   **Then** they see level, personal bests, streak and earned badges, and Back returns to where they were.
2. **Given** the public leaderboard, **When** a player looks at it, **Then** no name can be tapped.
3. **Given** someone who isn't in the group, or no longer is, **When** they ask the server, **Then** they get nothing.

### User Story 2 - Decide whether mine is seen (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a player in a group from before this feature, **When** they open the game, **Then** a notice says what the group
   will see. Nothing is shown to anyone until they answer it with "Got it".
2. **Given** the notice, **When** they choose to hide it instead, **Then** the group sees that they keep it private.
3. **Given** someone creating or joining a group, **When** they see the form, **Then** it says the same, and no notice follows.
4. **Given** any choice, **When** the player uses the switch in More, **Then** it changes at once for all their groups.

### Edge Cases

- Someone leaves or is removed while their page is open to another: the next request says they're not in the group.
- A player who hid their progress and joins another group: it stays hidden.
- A page from before the release that joins a group: it didn't say anything, so the player gets the notice.
- A recovery code: the choice comes along, since it belongs to the player.
- A member without a nickname: shown as in the list.

## Requirements *(mandatory)*

- **FR-001**: The server MUST give a player's progress only to someone in a group with them, and only while it's shared.
- **FR-002**: The reply MUST hold only the name, level, personal bests, streak and which badges are earned. No device ID,
  dates, badge counts or missed titles.
- **FR-003**: Progress MUST NOT be shared until the player has answered the notice or joined with a form that explains it.
- **FR-004**: The choice MUST be one for all groups, kept on the server, and changeable in More while in a group.
- **FR-005**: A refusal MUST say whether the player hides their progress or hasn't seen the notice yet.
- **FR-006**: The About text MUST say what a group can see.

## Success Criteria *(mandatory)*

- **SC-001**: Automated tests show an outsider, a former member and a member of another group get nothing.
- **SC-002**: After the release, every existing player starts as not shared, and no other data changes.
- **SC-003**: No automated accessibility violations on the new screen, the notice and More, in both looks.

## Out of Scope

Public profiles, comparing two players side by side, history over time, and a choice per group.
