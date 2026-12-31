# Feature Specification: Leaderboards and Nicknames (Build Step 3, second slice)

**Feature Branch**: `004-leaderboards`

**Created**: 2026-12-29

**Status**: Built; strings approved by the owner on 2026-12-29

**Input**: User description: "Leaderboards and nicknames, the next slice of PRD step 3: a daily
challenge board that resets each day and a Survival board that resets each week, with optional
nicknames, a word filter, and the Taquillazo badge for first place"

**Sources**: `movie-title-game-prd.md` v1.4 (sections 4, 5, 7, 9, 11, 12; F6), constitution v1.2.0,
step 2 spec (`specs/002-progression-survival/spec.md`), daily challenge spec
(`specs/003-daily-challenge/spec.md`)

## Clarifications

### Session 2026-12-29

- *Since 2026-12-31 a new player is also asked before the first round: see [015](../015-welcome/spec.md).*
- Q: When does the game ask for a nickname? → A: After a daily or Survival run ends, on the results
  screen. It is optional. Anyone who skips keeps playing normally and stays off the boards.
- Q: When is *Taquillazo* earned? → A: When a board closes, by whoever is first. The player sees it the
  next time they open the game.
- Q: How much of a board do players see? → A: Everyone who joined.
- Q: Does a lone player win *Taquillazo*? → A: No. The board needs at least 2 players.
- Q: Does a daily finished after midnight count on its board? → A: No. The board closes at midnight. The
  late finish still counts for XP and the streak.
- Q: When does the Survival week reset? → A: Sunday at midnight US Eastern, so it runs Monday to Sunday.

## Purpose

The daily gives the family the same five movies, but the only way to compare results is to paste them
into a chat. This slice shows who is ahead, today and this week, and gives players a reason to try to
beat someone they know.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Join the board after a score (Priority: P1)

A player finishes the daily or a Survival run. The results screen offers to put the score on the
leaderboard. They type a nickname, confirm, and see their place among the others.

**Why this priority**: without nicknames there is nothing to show on a board.

**Independent Test**: on two fresh devices, finish today's daily with different scores and join with
two nicknames. Confirm both devices show the same order, and that a third device that skips joining
never appears.

**Acceptance Scenarios**:

1. **Given** a player without a nickname, **When** a daily or Survival run ends, **Then** the results
   screen shows the score first, and below it an offer to join that the player can ignore.
2. **Given** the player enters an allowed nickname, **When** they confirm, **Then** their score is on the
   board within 5 seconds and the screen shows their rank.
3. **Given** the player declines, **When** they finish later runs, **Then** the full offer isn't repeated.
   A small link to join stays on the results screen and on the leaderboard screen.
4. **Given** the player already has a nickname, **When** a daily or Survival run ends, **Then** the score
   is added without asking and the results screen shows their rank.
5. **Given** a nickname that is taken or not allowed, **When** the player confirms, **Then** the game says
   which of the two it is, keeps what they typed, and lets them try again.
6. **Given** the player joins after finishing today's daily and some Survival runs this week, **When**
   the boards load, **Then** those scores already count.

---

### User Story 2 - See today's and this week's boards (Priority: P2)

A player opens the leaderboard from the start screen and switches between today's daily and this week's
Survival. Each board lists everyone who joined, highlights the player, and says when it closes.

**Why this priority**: the results screen shows the player's own rank. This is where they see who beat
them.

**Independent Test**: with a set of prepared scores that includes ties, open both boards in each
interface language and confirm the order, ranks, closing time and highlighted row.

**Acceptance Scenarios**:

1. **Given** players with different scores, **When** a board opens, **Then** it lists rank, nickname and
   score, highest first, with the player's own row marked by more than color.
2. **Given** two players with the same score, **When** the board opens, **Then** the one with the shorter
   total answer time is ahead, and both times are shown.
3. **Given** a player with several Survival runs this week, **When** the board opens, **Then** they appear
   once, with their best run.
4. **Given** a player without a nickname, **When** they open a board, **Then** they can read it, and it
   offers to join.
5. **Given** nobody has joined yet today, **When** the daily board opens, **Then** it says so and invites
   the player to play, instead of showing an empty list.
6. **Given** a board closed while the player was away, **When** they open the leaderboard, **Then** the
   new board is shown with the previous winner's nickname and score above it.

---

### User Story 3 - Win Taquillazo (Priority: P3)

A player is first when the daily board closes at midnight, or when the Survival week ends. The next
time they open the game, it announces the *Taquillazo* badge.

**Why this priority**: it rewards the boards, so it needs them to exist and be used.

**Independent Test**: with a controlled clock, finish a daily with two players, pass midnight, open the
game as the winner and confirm the badge is announced once. Confirm the other player gets nothing.

**Acceptance Scenarios**:

1. **Given** a player is first on a board with at least 2 players, **When** the board closes, **Then**
   the badge is theirs, and it is announced once the next time they open the game.
2. **Given** a player is first now but is overtaken before the board closes, **When** it closes, **Then**
   only the final leader earns the badge.
3. **Given** a board closed with only one player, **When** that player returns, **Then** no badge is given.
4. **Given** the player already has the badge, **When** they win again, **Then** it isn't announced again.

---

### User Story 4 - Change or remove a nickname (Priority: P4)

A player can change their nickname, or leave the leaderboards completely. The owner can remove any
nickname that shouldn't be there.

**Why this priority**: it keeps the boards pleasant and respects players' privacy, but the boards work
without it on day one of a family game.

**Independent Test**: change a nickname and confirm both boards show the new one. Leave, and confirm the
player disappears from both while their XP, badges and bests stay. Remove another as the owner and
confirm the same.

**Acceptance Scenarios**:

1. **Given** a player with a nickname, **When** they change it, **Then** every board shows the new one and
   the old one becomes free.
2. **Given** a player leaves the leaderboards, **When** anyone opens a board, **Then** they aren't on it.
   Their progress is unchanged and they can join again later.
3. **Given** the owner removes a nickname, **When** anyone opens a board, **Then** it is gone, and the
   player is offered to choose another.
4. **Given** the owner removes a nickname and blocks the device, **When** that player tries to join
   again, **Then** they can't. They can still play every mode.

---

### Edge Cases

- **A daily started before midnight and finished after**: it still counts for XP and the streak, as today,
  but not for the board, which has already closed. The results screen says so.
- **A Survival run that crosses the end of the week**: it counts for the week in which it ends.
- **The same score and the same total time**: both players share the rank, and the next rank is skipped.
  If they are first when the board closes, both earn the badge.
- **The player pauses, or leaves and comes back**: the time keeps running for the question on screen, so
  nobody gains by stopping to look up an answer. It can only cost them a tie.
- **A Survival run abandoned before the last life is lost**: it isn't finished, so it doesn't count.
- **A score of 0**: it counts and is shown like any other.
- **Someone clears their browser or uses a second device to play the daily again**: the game sees a new
  player. Accepted: there is no login, and the owner can remove an entry.
- **Two players ask for the same nickname at once**: only one gets it. The other is told it's taken.
- **A nickname that differs from another only in capitals, accents or spacing**: it counts as taken.
- **An innocent name that contains a blocked word**: the filter can be wrong. The player can pick another,
  and the owner can adjust the word list.
- **The connection fails while joining**: the game says so and keeps what was typed. A retry never
  creates a second entry.
- **The board can't load**: the results screen still shows the score, XP and badges.
- **The winner leaves, or is removed, before the board closes**: the next player is first. After it
  closes, a badge already earned is kept.
- **Daylight saving changes**: a day can last 23 or 25 hours and a week can be an hour shorter or longer.
  Boards still close at midnight US Eastern.

## Requirements *(mandatory)*

### Functional Requirements

**The boards** (PRD sections 4 and 5, F6)

- **FR-001**: There MUST be a daily board for each US Eastern date and a Survival board for each week.
  A week MUST run from Monday 00:00 to the next Monday 00:00, US Eastern.
- **FR-002**: The daily board MUST count dailies completed before midnight at the end of their own date.
- **FR-003**: The Survival board MUST count runs that ended during its week, one entry per player: the
  best by the order in FR-004.
- **FR-004**: Entries MUST be ordered by score, highest first, then by total answer time, shortest first.
  Players equal on both MUST share a rank.
- **FR-005**: Total answer time MUST be the sum, over the run's questions, of the time from the question
  being shown to the answer being received, measured by the backend.
- **FR-006**: Scores, times and ranks MUST be calculated by the backend. It MUST NOT accept any of them
  from the player's device (constitution Principle IV).
- **FR-007**: A completed run by a player with a nickname MUST be on its board within 5 seconds.
- **FR-008**: A board MUST show every player who joined and has an entry, with rank, nickname, score and
  total answer time. Long boards MAY load in parts, but every entry MUST be reachable.
- **FR-009**: A board MUST show when it closes, and the winner of the board before it, if there was one.
- **FR-010**: The player's own entry MUST be marked by more than color. Their rank and Survival personal
  best MUST be shown together without scrolling. Boards MUST NOT show how many people play the game.
- **FR-011**: Boards MUST be readable without a nickname.
- **FR-012**: Classic rounds MUST NOT appear on any board.

**Nicknames** (PRD sections 9 and 11)

- **FR-013**: A nickname MUST be optional. Skipping it MUST NOT limit any mode, score, XP, streak or badge
  except *Taquillazo*.
- **FR-014**: The offer to join MUST appear on the results screen of a daily or Survival run, below the
  score. It MUST NOT block any other action. After a player declines, it MUST shrink to a link.
- **FR-015**: A nickname MUST have 2 to 15 characters: letters, including accented letters and ñ, digits,
  spaces, hyphens, periods and apostrophes. Extra spaces MUST be removed.
- **FR-016**: Each nickname MUST belong to one device at a time. Nicknames that differ only in capitals,
  accents, spacing or punctuation MUST count as the same.
- **FR-017**: A nickname MUST pass a word filter that covers English and Spanish and catches simple
  disguises, such as digits in place of letters. The same check MUST apply to changes.
- **FR-018**: The offer MUST say that everyone with the link can see the nickname, and suggest not using
  a full real name.
- **FR-019**: A player MUST be able to change their nickname, up to 5 times a day, and to leave the
  leaderboards at any time.
- **FR-020**: When a player joins, their finished runs on boards still open MUST count.
- **FR-021**: The owner MUST be able to list nicknames, remove any of them, and block a device from
  joining again, without changing that player's progress.
- **FR-022**: Nothing sent to a player's device about another player may include a device ID, or anything
  beyond nickname, rank, score and total answer time.

**Taquillazo** (PRD section 5)

- **FR-023**: *Taquillazo* MUST be awarded to whoever is ranked first when a board closes, if the board
  has at least 2 players. It MUST be announced once, the next time that player opens the game.
- **FR-024**: Boards that closed before this slice is released MUST NOT award it.
- **FR-025**: Its name and condition MUST be shown on the progress screen in both languages, like other
  badges, with texts approved by the owner.

**Screens and data**

- **FR-026**: The start screen MUST have a way to open the leaderboards. The leaderboard screen MUST let
  the player switch between the daily and Survival boards.
- **FR-027**: Every new screen MUST be fully usable by keyboard and screen reader, and every new string
  MUST exist in Mexican Spanish and American English (constitution Principles III and VI).
- **FR-028**: The nickname length limits, daily change limit and minimum number of players for *Taquillazo*
  MUST be read from the config file (constitution Principle V).
- **FR-029**: The About page MUST say that the nickname is stored and public, that it is optional, and how
  to remove it. The owner's data export and deletion MUST cover nicknames.
- **FR-030**: Releasing this slice MUST keep every player's XP, badges, personal bests, streaks and rounds
  in progress. No current player may appear on a board without choosing a nickname.

### Out of Scope

A Classic board; all-time, monthly or per-language boards; browsing past boards beyond the previous
winner; private groups; decade and classification filters; recovery codes; logins; avatars, chat or
reactions; notifications; any change to scoring.

### Key Entities

- **Nickname**: a public name chosen by a player, tied to one device, unique, changeable and removable.
- **Board**: one US Eastern date for the daily, or one week for Survival. It is open or closed.
- **Entry**: one player's best counted run on a board: score and total answer time. Built from finished
  runs, never entered by hand.
- **Board winner**: whoever is ranked first when a board closes. More than one if they tie exactly.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: a finished run by a joined player is on the board on another device within 5 seconds, in 20
  out of 20 trials.
- **SC-002**: a new player can go from the results screen to seeing their rank in under 30 seconds.
- **SC-003**: ordering tests pass for different scores, tied scores, exact ties, several Survival runs by
  one player, and 200 entries.
- **SC-004**: closing-time tests pass for a daily finished one second before and after midnight, a run
  that crosses the end of the week, both daylight saving changes and a year change.
- **SC-005**: in automated tests, no request from a device can set or change a score, time, rank or another
  player's nickname.
- **SC-006**: the word filter rejects every entry of a test list of at least 50 offensive names in each
  language, including disguised ones, and accepts every entry of a list of 100 common names from Mexico
  and the US.
- **SC-007**: nothing the browser receives contains another player's device ID.
- **SC-008**: after release, every existing player's XP, badges, bests and streak are unchanged.
- **SC-009**: a board of 200 players opens in under 2 seconds on a mid-range phone over 4G, and running the
  game still costs $0 a month at the family's usage.
- **SC-010 (informational)**: the owner can see how many of the week's players joined the boards.

## Assumptions

Defaults the owner can still change:

- Both starting languages share one daily board. The movies are the same, though the choices differ.
- Total answer time is shown on the board, so a tie explains itself.
- The previous winner is shown because the badge is decided after the board disappears.
- Someone who knows today's movies from Classic or another device has an advantage. In a family game with
  no login, this is accepted.

## Dependencies

- The daily challenge (feature 003), live since 2026-12-28, and Survival (feature 002).
- Owner approval of the *Taquillazo* text, the nickname offer, error messages and the About text in both
  languages.
