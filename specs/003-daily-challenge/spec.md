# Feature Specification: Daily Challenge and Sharing (Build Step 3, first slice)

**Feature Branch**: `003-daily-challenge`

**Created**: 2026-12-28

**Status**: Draft

**Input**: User description: "Daily challenge and sharing, the first slice of PRD step 3: one
challenge of 5 movies a day, the same for everyone, one attempt, daily scoring and streaks, the two
streak badges, and a spoiler-free text result to share"

**Sources**: `movie-title-game-prd.md` v1.4 (sections 3, 4, 5, 7, 8, 9, 13; F2, F5, F7, F8),
constitution v1.1.0, step 2 spec (`specs/002-progression-survival/spec.md`)

## Clarifications

### Session 2026-12-28

- Q: Which part of step 3 comes first? → A: The daily challenge and sharing. Leaderboards, filters,
  the catalog review tool and catalog growth come later.
- Q: Does step 3 wait for the step 2 family playtest, which ends 2027-01-10? → A: No. Features are
  released when ready, even during the playtest. Its result is information, not a gate.

## Purpose

Step 2 gave players points, levels and badges. This slice adds a reason to come back on a particular
day: a short challenge that everyone gets, that can be played once, and whose result can be sent to
the family chat without spoiling it for anyone.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play today's challenge (Priority: P1)

A player opens the game, sees that today's challenge is available, picks a starting language and
plays 5 movies. The results screen shows the score and XP. For the rest of the day the start screen
shows that result, and says when the next challenge arrives.

**Why this priority**: streaks and sharing have no meaning without it.

**Independent Test**: on two fresh devices, play the daily on the same day in the same starting
language. Confirm both get the same questions, that a perfect run scores 950, and that neither can
play it again that day in either language.

**Acceptance Scenarios**:

1. **Given** the player hasn't played today's daily, **When** they open the start screen, **Then** the
   daily is offered beside Classic and Survival with a one-line description.
2. **Given** two players start the daily on the same day in the same language, **When** they play,
   **Then** both see the same 5 movies in the same order with the same choices: 2 easy, 2 medium and
   1 hard, easy to hard.
3. **Given** a player answers all 5 right, **When** the results appear, **Then** the score is 950 and
   the XP earned is 145 (95 for the score plus 50 for completing the daily).
4. **Given** a player has finished today's daily, **When** they return to the start screen or change
   the starting language, **Then** they can't play it again. They see today's result and when the
   next daily becomes available.
5. **Given** a daily is in progress, **When** the player reloads or closes and reopens the game,
   **Then** the same attempt resumes at the same question, in the language it was started in, with
   earlier answers unchanged.
6. **Given** midnight US Eastern has passed, **When** the player opens the start screen, **Then** a new
   daily is available.

---

### User Story 2 - Share the result without spoilers (Priority: P2)

After finishing, the player taps "Share" and sends a short text to the family chat: the game's name,
the date, the score, a row of marks for right and wrong answers, and a link to the game.

**Why this priority**: it is how other people hear about the day's challenge. The daily works without
it, but only for people who already remember to come back.

**Independent Test**: finish a daily on an iPhone, an Android phone and a desktop browser, share from
each, and confirm the text that arrives has every part and no movie title.

**Acceptance Scenarios**:

1. **Given** a finished daily on a phone, **When** the player taps Share, **Then** the phone's own share
   sheet opens with the text ready to send.
2. **Given** a device with no share sheet, **When** the player taps Share, **Then** the text is copied
   and a message says so.
3. **Given** any daily result, **When** it is shared, **Then** the text contains no movie title and
   no choice text, in any language.
4. **Given** someone can't tell the colors apart, **When** they read the row, **Then** right and wrong
   still look different.
5. **Given** the player left the results screen, **When** they come back later the same day, **Then**
   they can still share from the start screen.

---

### User Story 3 - Keep a daily streak (Priority: P3)

A player who completes the daily on consecutive days sees the streak grow. At 7 days they earn
*Permanencia voluntaria*, and at 30 days *Clásico de culto*.

**Why this priority**: it rewards a habit, which only matters once the daily exists and people play it.

**Independent Test**: with a controlled clock, complete dailies on 7 consecutive days and confirm the
count and the badge; then skip a day and confirm the next completed daily shows a streak of 1.

**Acceptance Scenarios**:

1. **Given** the player completed yesterday's daily, **When** they complete today's, **Then** the
   results screen shows the streak one day longer, whatever the score was.
2. **Given** the player completed yesterday's daily but not yet today's, **When** they open the game,
   **Then** the streak still shows, marked as needing today's daily to continue.
3. **Given** the player missed a whole day, **When** they open the game, **Then** the streak shows as
   0, and completing today's daily makes it 1.
4. **Given** a streak reaches 7 or 30 days, **When** the results appear, **Then** the matching badge is
   announced once and shows as earned on the progress screen.

---

### Edge Cases

- **Midnight passes during an attempt**: the player can finish it. It counts for the date it was
  started on, including for the streak. It closes for good when the player starts the new daily or
  when that next day ends, whichever comes first.
- **Both an unfinished attempt from yesterday and a new daily are available**: the start screen offers
  to finish the old one, and warns before starting the new one that the old one will close.
- **Starting Classic or Survival during a daily**: the daily is paused, not abandoned, because the
  player can't get another attempt. An unfinished Classic or Survival round is likewise kept while the
  daily is played.
- **An attempt that is never finished**: it earns no XP, doesn't count for the streak or any badge,
  and can't be restarted.
- **All 5 answers wrong**: the daily still counts as completed. It earns the 50 XP and keeps the streak.
- **The device's clock or time zone is wrong**: the date comes from the backend, always US Eastern.
- **Daylight saving changes**: a day can last 23 or 25 hours; the reset stays at midnight local time
  in US Eastern.
- **Two tabs open on the daily**: both show the same attempt, and only the first answer received counts.
- **A movie in today's daily loses its approval**: attempts already started finish as dealt. Later
  attempts that day get an approved replacement of the same difficulty, even though they then differ.
- **The player already saw one of today's movies in Classic or Survival**: accepted. The catalog is too
  small to keep them apart, and there is no daily leaderboard yet.
- **Sharing is cancelled or fails**: nothing is lost, and the player can try again. If copying isn't
  allowed either, the text is shown so it can be selected by hand.
- **The browser's data is cleared**: the device counts as new, so it could play the daily again and
  its streak is lost. Accepted until recovery codes exist.

## Requirements *(mandatory)*

### Functional Requirements

**The daily challenge** (PRD section 4, F2, F7)

- **FR-001**: Each US Eastern calendar date MUST have exactly one daily challenge of 5 approved movies:
  2 easy, 2 medium and 1 hard, in that order.
- **FR-002**: On a given date, every player who starts in the same language MUST get the same movies,
  choices and order. Players who start in the other language MUST get the same movies in the same
  order. The only exception is a movie that loses approval that day (Edge Cases).
- **FR-003**: Choosing a date's movies MUST prefer those used longest ago in a daily, so no movie
  repeats until every approved movie of its difficulty has been used. With 12 easy, 14 medium and 14
  hard movies, that is at least 6 days between repeats.
- **FR-004**: A date's challenge MUST NOT change once a player has started it, except as in FR-002, even
  if the catalog or config is updated that day. Players MUST NOT be able to see a future challenge.
- **FR-005**: Each device MUST get one attempt per date, in one starting language chosen before the
  first question. The game MUST say before starting that there is only one attempt.
- **FR-006**: An unfinished attempt MUST resume at the current question with the same choices and earlier
  answers. Playing another mode MUST NOT end it. It closes as described in Edge Cases.
- **FR-007**: The daily MUST have no filters and MUST allow movies of any rating.
- **FR-008**: All step 2 rules about server-held rounds, choices, the reveal card, title reports,
  accessibility and lost connections (step 2 FR-001 to FR-004, FR-021 and FR-023) MUST apply to the
  daily. The per-device freshness rule doesn't choose its movies; FR-003 does.

**Scoring, XP and badges** (PRD section 5, F5)

- **FR-009**: The daily MUST use the same points and combo rules as Classic. A perfect daily scores 950.
- **FR-010**: Completing a daily MUST award its score divided by 10, rounded down, plus 50 XP.
- **FR-011**: The daily MUST NOT have a personal best and MUST NOT count for *La secuela*.
- **FR-012**: A completed daily MUST count as a finished round for badges not tied to a mode: *Función de
  estreno*, *Doble función*, *No soy de Madrid*, *Traductor traicionero*, *Cinéfilo*, *El regreso* and
  *Maratón*. It MUST NOT count for badges that name Classic or Survival.
- **FR-013**: *Permanencia voluntaria* (7-day streak) and *Clásico de culto* (30-day streak) MUST be
  added, with names and conditions in both languages approved by the owner. *Taquillazo* stays hidden.
- **FR-014**: The daily's difficulty mix, completion XP and streak badge lengths MUST be read from the
  config file (constitution Principle V).

**Streak** (PRD section 5)

- **FR-015**: The streak MUST be the number of consecutive dates, ending today or yesterday, whose daily
  the device completed. The score doesn't matter. The backend MUST calculate it.
- **FR-016**: The start, daily results and progress screens MUST show the current streak.

**Sharing** (PRD section 4, F8)

- **FR-017**: A completed daily MUST be shareable from its results screen, and from the start screen
  until the next daily begins.
- **FR-018**: The shared text MUST contain the game's name, the challenge date, the number right out of
  5, the score, a row of 5 marks in question order, and a link to the game. It MUST be in the
  interface language.
- **FR-019**: The shared text MUST NOT contain a movie title, a choice, or anything else that identifies
  a movie.
- **FR-020**: Right and wrong marks MUST differ in shape or symbol as well as color.
- **FR-021**: Sharing MUST use the device's share sheet where there is one, and otherwise copy the text and
  confirm it. The game MUST NOT record who a result was shared with.

**Screens and data**

- **FR-022**: The start screen MUST show the daily as available, in progress or completed. When completed,
  it MUST show the result and when the next daily becomes available.
- **FR-023**: Every new string, including screen-reader labels, MUST exist in Mexican Spanish and American
  English (constitution Principle III).
- **FR-024**: The About page MUST say that daily results and streaks are stored with the device ID. The
  owner's existing data export and deletion MUST cover them.
- **FR-025**: Releasing this slice MUST keep every existing player's XP, badges, personal bests and any
  round in progress.

### Out of Scope

Leaderboards, nicknames and *Taquillazo*; decade and classification filters; posters and the TMDB
import; the catalog review tool (F9); growing the catalog past 40 movies; recovery codes; reminders or
notifications; streak freezes or repairs; playing past dailies; sharing Classic or Survival results;
shared images.

### Key Entities

- **Daily challenge**: one per US Eastern date: its 5 movies in order, and the choices for each starting
  language.
- **Daily attempt**: one device's single try at one date's challenge: starting language, answers, score,
  XP and status (in progress, completed or closed unfinished).
- **Streak**: consecutive completed dates for a device, derived from its attempts.
- **Shared result**: text built from a completed attempt. It isn't stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: across 60 simulated consecutive dates, every daily has the right mix, two devices always get
  the same challenge, and no movie repeats within 6 days.
- **SC-002**: in automated tests, no device can complete the same date's daily twice, whether by
  reloading, switching language, switching mode or using two tabs.
- **SC-003**: an interrupted daily resumes at the right question with no lost or changed answer, in 10
  out of 10 trials.
- **SC-004**: a perfect daily scores 950 and earns 145 XP.
- **SC-005**: shared text built for every approved movie in both languages contains none of that movie's
  titles or choices.
- **SC-006**: a player can go from the results screen to a ready-to-send message in 2 taps or fewer on
  iPhone and Android, and in 1 click to copied text on a desktop without a share sheet.
- **SC-007**: streak tests pass for consecutive days, a missed day, a finish after midnight, both
  daylight saving changes and a year change.
- **SC-008**: before an answer locks, nothing the browser receives reveals the right choice or a choice's
  source type.
- **SC-009**: the first daily question appears in under 3 seconds on a mid-range phone over 4G, and
  running the game still costs $0 a month at the family's usage.
- **SC-010 (informational)**: the owner can see how many devices completed 3 or more dailies in a week.
  The PRD's launch goal is 10.

## Assumptions

- The 40-movie catalog is enough to release. Easy movies start repeating on day 7, so regular players
  will recognize some until the catalog grows.
- US Eastern is used for everyone, wherever they are (PRD section 4).
- The PRD's shared text is a score, a row of squares and a link. The game's name, date and number right
  are added so the message makes sense on its own.
- The step 2 exit test, run on or after 2027-01-11, will include daily rounds as finished rounds, so it
  measures the game as released and not step 2 alone.

## Dependencies

- An owner-approved amendment to constitution Principle VII, which says a later step can't start until
  the earlier step's exit test passes. The owner's decision is recorded in the PRD (section 13), but
  the constitution still needs to allow it before the plan's Constitution Check.
- Owner approval of the two badge texts, the shared text and the new interface strings in both languages.
