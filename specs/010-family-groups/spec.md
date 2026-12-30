# Feature Specification: Private Family Groups

**Feature Branch**: `010-family-groups`

**Created**: 2026-12-30

**Status**: Approved by the owner on 2026-12-30; in progress

**Input**: "Private family groups", from the "later" list in PRD section 7. The owner chose it on 2026-12-30.

## Clarifications

### Session 2026-12-30

- Q: How does someone join? → A: With an invite link, or by typing its short code.
- Q: Can someone play only in a group, off the public leaderboard? → A: Yes, they choose.
- Q: How many groups can one person be in? → A: Several, up to 5.
- Q: Who manages a group? → A: Only its creator. If they leave, the longest-standing member takes over.

## Purpose

The leaderboards are open to anyone with the link to the game. A family wants its own: the same boards, with only the
people they invited. It also lets someone, such as a child, compete without appearing in public.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Compete with my family (Priority: P1)

A player creates a group and sends its link to the family chat. Whoever opens it joins with a nickname, and they all see
the daily and Survival boards with only their group on them.

**Why this priority**: this is the feature.

**Independent Test**: create a group in one browser, open its link in a second and join. Finish a daily in both. Each sees
both players on the group's board, and a third browser outside the group can't.

**Acceptance Scenarios**:

1. **Given** a player with or without a nickname, **When** they create a group, **Then** they choose its name, and a nickname
   if they have none, and get a link to share and a code.
2. **Given** someone who has never played, **When** they open the link, **Then** they see the group's name, and join by
   choosing a nickname.
3. **Given** a player with a nickname, **When** they open the link and accept, **Then** they join with that nickname.
4. **Given** a player who types the code, **Then** it works the same as the link.
5. **Given** a member who already finished today's daily, **When** they join, **Then** that score is on the group's board.
6. **Given** a player in two groups, **When** they open the leaderboard, **Then** they can switch between Everyone and each
   group, and the game remembers the last one.
7. **Given** a member, **When** they finish a daily or Survival run that counts, **Then** the results show their place on each
   board they're on.

---

### User Story 2 - Only my family sees me (Priority: P1)

Someone joins a group and chooses to stay off the public leaderboard.

**Independent Test**: join a group with the public leaderboard off, and finish a daily. The score is on the group's board and
not on the public one. Turn it on, and it appears there too.

**Acceptance Scenarios**:

1. **Given** someone without a nickname who joins or creates a group, **When** they choose it, **Then** the game asks whether to
   show them on the public leaderboard too. The box starts unticked.
2. **Given** a player already on the public leaderboard, **When** they join a group, **Then** they stay on it, unless they change
   it on the leaderboard screen.
3. **Given** a player who isn't public, **When** a public board closes, **Then** they can't win it or be named on it.

---

### User Story 3 - Look after the group (Priority: P2)

The creator renames the group, removes someone, replaces the invite or deletes the group. Members can leave.

**Independent Test**: remove a member. They no longer see the group, and the old link and code no longer work.

**Acceptance Scenarios**:

1. **Given** the creator, **When** they remove a member and confirm, **Then** that member leaves the group and the invite is
   replaced, so they can't return with the old one.
2. **Given** the creator, **When** they replace the invite and confirm, **Then** the old link and code stop working and
   everyone already in stays.
3. **Given** a member who isn't the creator, **Then** they can see who is in the group, share the invite and leave, and
   nothing else.
4. **Given** the creator leaves, **Then** the longest-standing member takes over. If nobody is left, the group is deleted.
5. **Given** a group is deleted, **Then** no player loses scores, XP, badges or their nickname.

### Edge Cases

- An invite that was replaced, or whose group was deleted: the game says it no longer works and lets the person play.
- Opening the invite to a group they're already in: it opens that group's board.
- A full group, or a player already in 5 groups: the game says so.
- Opening a link in the middle of a round: joining doesn't lose the round.
- A link opened inside another app may use a separate browser, where the player looks new. The code can be typed in their
  usual browser, and the join screen says so.
- "Leave the leaderboards" takes a player off the public board only. The nickname is removed when they're in no group either.
- A nickname removed by the owner leaves every board. The player stays in their groups and is asked for another.
- A player blocked by the owner is on no board, public or private.
- A device that recovers a player with a code gets that player's groups. Replaced progress without a code leaves its groups.
- Nicknames stay unique in the whole game, so a private player's nickname shows as taken to others.

## Requirements *(mandatory)*

### Groups and invites

- **FR-001**: Any player MUST be able to create a group with a name of 2 to 25 characters that passes the word filter.
- **FR-002**: Each group MUST have one working invite, a link and a short code, made at random and impractical to guess.
- **FR-003**: Whoever opens a working invite MUST see only the group's name and number of members before joining.
- **FR-004**: Joining MUST always need a tap; opening a link MUST NOT join by itself.
- **FR-005**: Wrong codes MUST be limited per device and day.
- **FR-006**: A player MUST be able to be in up to 5 groups, and a group to have up to 30 members. These limits, the name
  length and the wrong-code limit MUST be in the config file.
- **FR-007**: Only the creator MUST be able to rename or delete the group, remove members or replace the invite. The server
  MUST check this.
- **FR-008**: Removing a member MUST replace the invite. The game says so before confirming.

### Boards

- **FR-009**: Each group MUST have the same daily and Survival boards as the public ones, with the same scores, order, ties
  and closing times, and only its current members on them.
- **FR-010**: A group's board, members and invite MUST be sent only to its members.
- **FR-011**: A group's board MUST name its previous winner among current members. *Taquillazo* stays for the public boards.
- **FR-012**: A player MUST be able to turn the public leaderboard on or off at any time. Off MUST take them off every open
  public board at once.
- **FR-013**: Players who had a nickname before the release MUST stay on the public leaderboard.
- **FR-014**: Nothing sent to a member about another may include a device ID, or whether they're public or in other groups.

### Everything else

- **FR-015**: The owner MUST be able to list groups, rename or delete one, and remove a member, from the owner's tools.
- **FR-016**: Deleting a player's data MUST delete their memberships.
- **FR-017**: The About text MUST say that groups and memberships are stored, who sees them, and how to leave.
- **FR-018**: Groups MUST be optional. No mode, score, XP, streak or badge may depend on them.
- **FR-019**: Everything MUST work in both languages, by keyboard and with a screen reader, at 320 pixels wide.

## Success Criteria *(mandatory)*

- **SC-001**: A new person can go from tapping the link to being in the group in under 30 seconds.
- **SC-002**: A finished run is on the group's board on another member's phone within 5 seconds.
- **SC-003**: In automated tests, someone outside a group can't get its board, members or invite in any way.
- **SC-004**: In automated tests, a player who isn't public never appears on a public board or as its winner.
- **SC-005**: Existing progress, nicknames, boards and badges are unchanged by the release, checked with exports before and
  after.
- **SC-006**: No automated accessibility violations on the new screens.
- **SC-007**: The game still costs $0 a month and stays under 50 KB of JavaScript.

## Out of Scope

Chat, comments or reactions; notifications; avatars or group pictures; approving members one by one; several managers;
boards of group against group; all-time boards; badges for groups; and a list of groups to browse.

## Rules this changes

The owner approved two changes to the project's rules on 2026-12-30:

- **PRD section 7**: private family groups move from "later" into scope.
- **Constitution, Privacy** (version 1.3.0): "store only a nickname, a random device ID, scores and answers" also allows a
  group's name and its members. Group names pass the word filter and the owner can delete them.

## Assumptions

- Anyone with the invite can join, so a forwarded link lets others in. The creator can remove them.
- The invite code travels in a part of the link that browsers don't send to the web host.
- The release adds stored data, so the live database is backed up first.
- It may ship during the playtest that ends on 2027-01-10. It adds a reason to come back, so the exit test notes its date.
- The owner approves the English and Spanish text before it ships.
