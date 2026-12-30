# Feature Specification: Hints

**Feature Branch**: `011-hints`
**Created**: 2026-12-30
**Status**: Approved by the owner through questions on 2026-12-30, strings included
**Input**: "Which idea should I build next?" Hints.

## Decisions by the owner (2026-12-30)

- A hint removes two wrong titles, so two are left.
- A right answer after a hint gives half its points and still counts for the combo.
- Two hints per round, in Classic and Survival. None in the daily challenge.
- *Cartelera llena* (perfect Classic) and *Sin rasguños* (first 15 in Survival) can't be earned with hints. Every other
  badge can.

## User Story 1 - Get unstuck (P1)

A player who doesn't know a movie uses a hint and chooses between two titles instead of four.

**Independent test**: in a Classic round, use a hint, answer right, and see half the points.

1. **Given** a Classic or Survival question, **when** the player uses a hint, **then** two wrong titles can no longer be
   chosen, the right one never is one of them, and the screen says the movie gives half the points.
2. **Given** a hint was used, **when** the player answers right, **then** they get half the points that answer would have
   given, the combo grows as usual, and the reveal says why the points are half.
3. **Given** a hint was used, **when** the player answers wrong, **then** it is a normal miss: no points, the combo resets,
   and Survival takes a life.
4. **Given** both hints are used, **then** the screen says none are left in this round.
5. **Given** the daily challenge, **then** no hint is offered.

## User Story 2 - Fair for everyone (P2)

1. **Given** a hint was used, **when** the page reloads or the request repeats, **then** the same two titles are out and only
   one hint is spent.
2. **Given** a perfect Classic round or a clean first 15 in Survival with a hint among them, **then** its badge isn't earned.
3. **Given** the hint removed Spain's title, **then** the answer doesn't count as rejecting it (*No soy de Madrid*).

## Requirements

- **FR-001**: Two hints per Classic round and per Survival run, filtered or not; at most one per question.
- **FR-002**: The server MUST choose the titles to remove, at random among the wrong ones, and MUST remember them.
- **FR-003**: Nothing sent before the lock may say more about the answer than which titles are out.
- **FR-004**: The server MUST halve the points, rounded to a whole number, after the combo multiplier.
- **FR-005**: A removed title MUST be refused as an answer.
- **FR-006**: A repeated request MUST spend one hint and return the same titles.
- **FR-007**: Rounds with hints count for XP, personal bests, leaderboards and groups, at their lower score.
- **FR-008**: *Cartelera llena* needs a round without hints. *Sin rasguños* needs its first 15 without hints.
- **FR-009**: A daily challenge MUST refuse a hint.
- **FR-010**: Removed titles MUST be marked by more than color, stay in place, and be announced to screen readers.
- **FR-011**: The number of hints, the titles removed and the share of points MUST be in the config file.
- **FR-012**: The About text MUST say that the hints used are stored.

## Success Criteria

- **SC-001**: For every question of a test round in both languages, the right title is never removed.
- **SC-002**: The published maximums (2,825 and 950) don't change.
- **SC-003**: Every round, answer and score from before the release is unchanged after it.

## Assumptions

- A round already open at the release gets its two hints.
- The results screen doesn't mention hints; the reveal does, one movie at a time.
