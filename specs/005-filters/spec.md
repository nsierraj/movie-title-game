# Feature Specification: Decade and Rating Filters (Build Step 3, third slice)

**Feature Branch**: `005-filters`

**Created**: 2026-12-29

**Status**: Built; strings approved by the owner on 2026-12-29

**Input**: User description: "Filters now": the decade and classification filters of PRD section 4 (F12),
built on the 90-movie catalog.

## Clarifications

### Session 2026-12-29

- Q: Build the filters before the catalog reaches 150 movies? → A: Yes.
- Q: Only 3 of the PRD's 8 decades have 10 movies. How should the decade filter look? → A: Group the old
  ones: 1970s and earlier, 1980s, 1990s, 2000s, 2010s. Older decades split out, and the 2020s appear, once they
  reach 10 movies.
- Q: How should the rating filter look? → A: All five US ratings, each with its number of movies.

Already decided in the PRD: several choices per filter; at least 10 matching movies to start; filtered rounds
earn XP, badges and combos but don't count for leaderboards or personal bests; no filters on the daily; the
game remembers the last filters.

## Purpose

Players know some eras better than others, and some play with children. Filters let them choose what they're
asked about, without making the leaderboards unfair.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play only the movies I want (Priority: P1)

Before a Classic or Survival round, a player opens the filters, picks one or more decades or ratings, sees how
many movies match, and plays. Every movie in the round matches.

**Why this priority**: this is the feature.

**Independent Test**: pick 1990s and finish a Classic round; confirm all 10 movies are from 1990 to 1999.
Repeat with G and PG in Survival.

**Acceptance Scenarios**:

1. **Given** a first visit, **When** the start screen opens, **Then** no filter is set and the screen says the
   round uses all movies.
2. **Given** the filters are open, **When** the player changes a choice, **Then** the number of matching movies
   updates at once.
3. **Given** choices in both filters, **When** the round is dealt, **Then** each movie matches one of the chosen
   decades and one of the chosen ratings.
4. **Given** fewer than 10 movies match, **When** the player looks at the filters, **Then** the game says so and
   asks for another decade or rating, and Play doesn't start a round.
5. **Given** the matching movies can't supply the usual difficulty mix, **When** a round is dealt, **Then** it is
   filled with the difficulties available, still easy to hard and without repeats.

---

### User Story 2 - Know what a filtered round counts for (Priority: P2)

A player with filters on sees, before playing and on the results, that the round earns XP and badges but not a
leaderboard place or personal best.

**Why this priority**: remembered filters could otherwise keep a player off the leaderboard without them noticing.

**Independent Test**: finish a filtered Survival run with a score above the personal best; confirm the best, the
weekly board and *Taquillazo* are unchanged, XP rises, and the results say why.

**Acceptance Scenarios**:

1. **Given** a filter is set, **When** the start screen shows, **Then** it names the active filters and says what
   the round doesn't count for, even with the filters closed.
2. **Given** a filtered run ends, **When** the results show, **Then** they show score, XP, level and badges, and
   the note instead of a personal best, a place or the offer to join.
3. **Given** a filtered score is the player's highest, **When** they later finish an unfiltered round, **Then** that
   round is compared only with unfiltered ones.

---

### User Story 3 - Keep or clear my filters (Priority: P3)

The game remembers the last filters on the device, and one press clears them.

**Why this priority**: a convenience on top of the first two.

**Independent Test**: play with a filter, reload, confirm it is still set, clear it and confirm the next round uses
all movies.

**Acceptance Scenarios**:

1. **Given** a player used filters, **When** they come back, **Then** the same ones are set.
2. **Given** filters are set, **When** the player clears them, **Then** both return to all movies.
3. **Given** a filtered round ends, **When** the player presses "Play again", **Then** the new round uses the same
   filters.

---

### Edge Cases

- **All or none of the options chosen**: both mean no filter, so the round counts normally.
- **Remembered filters that stop matching 10 movies, or name an option that no longer exists**: missing options
  are dropped. If too few movies are left, the player is asked to add one. The filters are never dropped silently
  in a way that lets an excluded rating in.
- **A Survival run that uses up every matching movie**: it ends as completed, as it does today for the whole
  catalog.
- **A round in progress**: it keeps the filters it started with, after a reload or a change on the start screen.
- **A catalog release during a filtered run**: movies are only added or removed among the matching ones.
- **The daily**: ignores the filters. The start screen makes clear they apply to Classic and Survival only.
- **The count can't load**: the player can still play without filters.
- **A movie seen recently**: the existing order still applies, unseen first, so small sets repeat sooner.

## Requirements *(mandatory)*

### Functional Requirements

**Choosing**

- **FR-001**: Before a Classic or Survival round the player MUST be able to choose any number of decades and any
  number of ratings. By default there MUST be no filter.
- **FR-002**: The decades MUST be 1970s and earlier, 1980s, 1990s, 2000s, 2010s and 2020s (added
  2026-12-30, once they had 10 movies). The groups MUST be read from the config
  file, so one can be split or added as the catalog grows (constitution Principle V).
- **FR-003**: The ratings MUST be the US ratings G, PG, PG-13, R and Not rated.
- **FR-004**: Each option MUST show how many movies it has, and the screen MUST show how many match the whole
  choice, updated within 0.2 seconds of a change.
- **FR-005**: A round MUST need at least 10 matching movies. Below that, the game MUST explain it and ask for another
  decade or rating. The backend MUST enforce the same rule.
- **FR-006**: The game MUST remember the last filters on the device and MUST offer a way to clear them at once.
- **FR-007**: The start screen MUST show the active filters without opening them.
- **FR-008**: Movies in every offered decade group MUST number at least 10. The release check MUST fail otherwise,
  and MUST fail if an approved movie belongs to no group.

**Dealing**

- **FR-009**: Every movie in a filtered round MUST match one chosen decade, if any is chosen, and one chosen rating,
  if any is chosen.
- **FR-010**: If the matching movies can't supply the usual difficulty mix, the round MUST borrow from the other
  difficulties, with no repeated movie.
- **FR-011**: A round MUST keep its filters until it ends, whatever happens on the start screen.
- **FR-012**: The daily challenge MUST ignore filters.
- **FR-013**: Nothing sent before an answer is locked may reveal more about it than an unfiltered question does
  (constitution Principle IV). Counts per option are allowed; titles are not.

**What counts**

- **FR-014**: A filtered round MUST earn XP and badges and use combos like any other.
- **FR-015**: A filtered round MUST NOT count for the Survival leaderboard, *Taquillazo* or either personal best, nor
  for the badge for beating a personal best.
- **FR-016**: Before a filtered round and on its results, the game MUST say what it doesn't count for. The results
  MUST NOT offer to join the leaderboard.
- **FR-017**: A choice that excludes nothing MUST be treated as no filter.

**Screens and release**

- **FR-018**: The filters MUST be fully usable by keyboard and screen reader, on a phone 320 pixels wide, and every
  string MUST exist in Mexican Spanish and American English (constitution Principles III and VI).
- **FR-019**: Releasing this slice MUST keep every player's XP, badges, bests, streak, nickname and rounds in
  progress. Rounds played before it MUST count as unfiltered.

### Out of Scope

Filters by genre or difficulty; filters on the daily; separate boards or bests for filtered rounds; showing the rating
on the question; new movies; any change to scoring.

### Key Entities

- **Filter choice**: the decades and ratings picked. Remembered on the device and recorded with each round.
- **Decade group**: a name and a range of years, set in the config file.
- **Rating**: the US age rating already recorded for each movie.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: in 1,000 simulated filtered rounds over valid choices, no movie falls outside the filter and none repeats
  within a round.
- **SC-002**: for every combination of options, the number shown equals the number of matching approved movies.
- **SC-003**: a player can set a filter and start a round in under 15 seconds.
- **SC-004**: in automated tests, no filtered round changes a personal best, a leaderboard or its winner, including one
  requested directly from the backend.
- **SC-005**: after release, every existing player's XP, badges, bests, streak and nickname are unchanged.
- **SC-006**: the page stays within its 50 KB limit, and running the game still costs $0 a month.

## Assumptions

Defaults the owner can still change:

- The filters sit on the start screen, below the mode, closed until opened.
- The 1980s got their own option on 2026-12-29, once the catalog had 16 movies from that decade. "1970s and earlier" has 23.
- Small sets repeat movies often: a group of 13 fills one round and little more. More movies fix this.
- Badges can be earned in filtered rounds even where a filter makes them easier (PRD section 4).
- A child-friendly choice (G and PG) doesn't change the daily, which can include an R-rated movie, as the PRD accepts.

## Dependencies

- The 90-movie catalog, its years and US ratings.
- The Survival leaderboard and personal bests (features 002 and 004).
- Owner approval of the new texts in both languages.
