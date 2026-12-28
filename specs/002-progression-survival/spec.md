# Feature Specification: Progression and Survival (Build Step 2)

**Feature Branch**: none (no branch hook installed; work is on `main`)

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "build step 2 (PRD section 13): prove the loop — backend, scoring, XP,
badges and Survival mode"

**Sources**: `movie-title-game-prd.md` v1.3 (sections 4, 5, 7, 8, 9, 12, 13; F2, F5, F10, F11),
constitution v1.1.0, step 1 spec and playtest result (`specs/001-classic-mode-prototype/`)

## Clarifications

### Session 2026-12-27

- Q: Survival runs out of movies after 20 questions with today's catalog. What should step 2 do?
  → A: Grow the catalog in step 2, through the same review, to at least 40 approved movies:
  12 easy, 14 medium, 14 hard. Survival never repeats a movie within a run.
- Q: Which of the PRD's 18 badges ship in step 2? → A: 15. The 13 that step 2 features support,
  plus *Crítico de cine* (step 2 adds the report queue) and *Cinéfilo* (shown and counted, though
  it can't be earned until the catalog passes 100 movies). *Permanencia voluntaria*, *Clásico de
  culto* and *Taquillazo* wait for step 3.
- Q: What result moves the project to step 3? → A: At least 3 of 5 family players come back
  unprompted on at least 2 different days within 2 weeks, as shown by the backend's records.

### Session 2026-12-28

- Q: *Cinéfilo* needs 100 different movies, but the catalog has 40. What should it need? → A: 30, so
  it can be earned in step 2. This replaces the "can't be earned" part of the badge answer above.
- Q: Which language does a first-time player get? → A: Spanish, for the interface and the
  preselected starting language, whatever the browser's language. A saved choice still wins.

## Purpose

Step 1 showed that the content is fun: the family playtest was judged a go on 2026-12-27. Step 2
answers the next question: does a reason to come back (points, levels, badges and a second mode)
make people return on their own, on a later day? It adds a small hosted backend, because anything
that records a score must be calculated where players can't tamper with it (constitution
Principle IV). Daily challenge, leaderboards, nicknames, sharing, filters and the full catalog wait
for step 3.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Classic rounds earn points, XP and levels (Priority: P1)

A returning player plays a Classic round exactly as in step 1, but now each right answer earns
points, consecutive right answers build a combo, and the results screen shows the score, the XP
earned, progress toward the next level, and whether this beat their personal best. Their progress
is still there the next time they open the game on the same device.

**Why this priority**: this is "the loop". Without points and progress that persist, there is
nothing new to test in step 2.

**Independent Test**: on a fresh device, play two Classic rounds, close the browser, reopen it, and
confirm the score, XP, level and personal best shown match what the rules in PRD section 5 give
for the answers played.

**Acceptance Scenarios**:

1. **Given** a question is on screen, **When** the player answers it right, **Then** the reveal
   card shows the points earned for that question (difficulty points times the current combo
   multiplier) and the current combo.
2. **Given** the player has a combo of 4, **When** they answer wrong, **Then** the question scores
   zero and the combo resets.
3. **Given** a player answers all 10 questions of a Classic round right, **When** the results
   screen appears, **Then** the score is 2,825.
4. **Given** a round has finished, **When** the results screen appears, **Then** it shows the
   number correct out of 10, the score, the XP earned (score divided by 10, rounded down), the
   player's level and progress to the next level, and whether the score is a new personal best.
5. **Given** the player earned enough XP to pass a level, **When** the results screen appears,
   **Then** it announces the new level by name in the interface language.
6. **Given** the player closes the browser after a round, **When** they reopen the game on the same
   device, **Then** their level, XP and personal bests are unchanged.

---

### User Story 2 - Play Survival (Priority: P1)

A player chooses Survival instead of Classic. Questions keep coming, easy first, then medium, then
hard, until the player has missed three. The score and combo work as in Classic. When the third
life is gone, the results screen shows how many they got right, the score, XP and their Survival
personal best.

**Why this priority**: the PRD names Survival as part of step 2, and it is the mode that rewards a
long session, which Classic's fixed 10 questions can't.

**Independent Test**: start a Survival run, deliberately miss three questions at different points,
and confirm the run ends on the third miss with the right count, score and personal best.

**Acceptance Scenarios**:

1. **Given** the player is on the start screen, **When** they look at the options, **Then** they
   can choose Classic or Survival, with a one-line description of each in the interface language.
2. **Given** a Survival run has started, **When** questions appear, **Then** the first 5 are easy,
   the next 10 are medium, and every later one is hard, with no movie repeated within the run.
3. **Given** a Survival run is in progress, **When** a question is on screen, **Then** the player
   can see how many lives remain, by text or symbol as well as color.
4. **Given** the player has one life left, **When** they answer wrong, **Then** the run ends and the
   results screen shows the number correct, the score, the XP earned and the Survival personal
   best.
5. **Given** the run reaches a point where no unused movie is left for the next question, **When**
   the player continues, **Then** the run ends as a completed run: the results screen says the
   player has seen every movie, and the score, XP and personal best count normally.

---

### User Story 3 - Earn badges (Priority: P2)

A player sees a badge appear on the results screen the moment they earn it, for example
*Función de estreno* after their first round. A progress screen lists every badge, earned or not,
with what it takes to earn each one.

**Why this priority**: badges give a reason to try things the player wouldn't otherwise (playing in
the other language, playing a fifth round today). They add to the loop but the loop works without
them.

**Independent Test**: on a fresh device, finish one Classic round in English and one in Spanish,
and confirm *Función de estreno* appears after the first and *Doble función* after the second,
and both show as earned on the progress screen.

**Acceptance Scenarios**:

1. **Given** the player meets a badge's condition during a round, **When** the results screen
   appears, **Then** the new badge is shown with its name and what it was earned for.
2. **Given** the player opens the progress screen, **When** it loads, **Then** it shows their level
   and XP, their personal best in each mode, and every step 2 badge marked earned or not earned,
   each with its condition.
3. **Given** a badge is already earned, **When** the player meets its condition again, **Then** it
   is not announced again.

---

### User Story 4 - Report a wrong title to the owner (Priority: P3)

A player who thinks a title is wrong taps "Report this title" on the reveal card. Instead of opening
the share sheet as in step 1, the report goes straight to the owner's review queue, and the player
sees a confirmation. The owner reviews open reports and marks each one confirmed or dismissed.

**Why this priority**: the step 1 report works, but it depends on the player sending a message.
With a backend, one tap can do it (PRD F10). Few reports are expected with 20 reviewed movies.

**Independent Test**: report a title from the reveal card, then confirm the owner can see the report
with the movie, starting language and time, and can mark it confirmed or dismissed.

**Acceptance Scenarios**:

1. **Given** the reveal card is showing, **When** the player taps "Report this title", **Then** the
   report is recorded with the movie, the starting language and the time, and the player sees a
   confirmation in the interface language.
2. **Given** the player already reported this movie, **When** they tap the button again, **Then** no
   second report is recorded and the player is told it was already reported.
3. **Given** open reports exist, **When** the owner reviews them, **Then** the owner can mark each
   one confirmed or dismissed without changing code.

---

### User Story 5 - Install the game on a phone (Priority: P4)

A player adds the game to their phone's home screen and opens it from there like an app, in
portrait.

**Why this priority**: the PRD sets the icon label as a step 2 decision, and returning is easier
from an icon than from an old message. The loop still works from a link.

**Independent Test**: on an Android phone and an iPhone, add the game to the home screen, confirm
the icon label, and open it from the icon.

**Acceptance Scenarios**:

1. **Given** the player opens the game in a phone browser, **When** they add it to the home screen,
   **Then** the icon shows the label decided in PRD section 12 ("Not Its Name" unless the owner
   changes it).
2. **Given** the game was installed, **When** the player opens it from the icon, **Then** it opens
   full screen in portrait. On Android it shows the same progress as the browser where it was
   installed. On iPhone, the installed app may keep its own storage and start as a new device;
   this is accepted until recovery codes exist.

---

### Edge Cases

- **Connection drops mid-question**: the game says so in the interface language, keeps the current
  question on screen, and retries. An answer tapped while offline is sent once the connection
  returns, and it counts only once (PRD F11). This replaces step 1's rule that a round continues
  offline.
- **Reload or close mid-round**: reopening resumes the unfinished round at the current question,
  with the same choices. A reload can't change the question, undo an answer or restore a life.
- **Starting a new round while one is unfinished**: the unfinished round is abandoned. It earns no
  XP, counts toward no badge and is not a personal best.
- **Double tap or two devices answering the same question**: only the first answer the server
  receives counts.
- **Player clears the browser's data**: the device gets a new random ID and starts at level 1 with
  no badges. The old progress can't be recovered in step 2. The About page says so.
- **Two browsers on one phone** (for example, the browser and the installed icon on iPhone, which
  may not share storage): each may count as a separate device. This is accepted in step 2.
- **A badge and a level-up on the same round**: both are shown on the results screen.
- **A badge earned outside a round** (*Crítico de cine*, when the owner confirms a report): it is
  announced the next time the player opens the game.
- **XP past level 10**: levels keep going with the same cost formula. Every level from 10 up uses
  level 10's name, with its number.
- **A movie becomes unapproved while a round is in progress**: the round finishes with the
  questions already dealt. New rounds never include it.
- **First answer in a Survival run is wrong**: the player loses a life and the run continues; only
  the third miss ends it.
- **Day boundaries** (*Palomitas grandes*, *El regreso*): a "day" runs from midnight to midnight US
  Eastern time, the same boundary the PRD sets for the daily challenge.

## Requirements *(mandatory)*

### Functional Requirements

**Server-held rounds** (constitution Principle IV)

- **FR-001**: Every round that earns points, XP or badges MUST be dealt, checked and scored by the
  backend. The browser MUST NOT receive which choice is correct, or the source type of any choice,
  until the player's answer for that question is locked. Until then, all four choices carry the
  same language tag, so a Spain title isn't marked or pronounced as Spain's Spanish. This replaces
  step 1's FR-018 for choices before the lock; the reveal card tags each title as in step 1.
- **FR-002**: Scores, XP, levels, personal bests and badges MUST be calculated by the backend from
  the answers it recorded. The backend MUST NOT accept any of them from the browser.
- **FR-003**: Each device MUST get a random device ID the first time it plays. Progress belongs to
  that ID. The game MUST NOT ask for a name, email, nickname or login in step 2.
- **FR-004**: All step 1 rules about rounds, questions, choices, the reveal card, language and
  accessibility (step 1 FR-001 to FR-019) still apply unless a requirement below changes them. The
  freshness rule (step 1 FR-003) is now applied per device ID across both modes.

**Scoring and progression** (PRD section 5, F5)

- **FR-005**: A right answer MUST score the difficulty's points (easy 100, medium 150, hard 200)
  times the combo multiplier for the number of right answers in a row, counting this one: 1 to 2
  ×1, 3 to 5 ×1.5, 6 to 8 ×2, 9 or more ×3. A wrong answer scores zero and resets the combo.
- **FR-006**: A perfect Classic round MUST score 2,825. The same rules, applied to the PRD's daily
  mix (2 easy, 2 medium, 1 hard), MUST give 950, checked by automated test even though the daily
  challenge is built in step 3.
- **FR-007**: Each finished round MUST award XP equal to its score divided by 10, rounded down.
- **FR-008**: Moving up from level *n* MUST cost 100 × *n* XP, so reaching level 10 takes 4,500 XP
  in total. Each level from 1 to 10 MUST have a movie-job name in Mexican Spanish and American
  English (level 1 *Palomero* / Popcorn Seller, level 10 *Director* / Director), all approved by the
  owner.
- **FR-009**: The game MUST keep one personal best score per mode for each device, and say on the
  results screen when a round beats it.
- **FR-010**: Points, combo thresholds and multipliers, XP rules, level costs, level names, badge
  conditions and Survival rules MUST be read from the one config file, and tests MUST derive their
  expected values from it (constitution Principle V).

**Survival** (PRD section 4, F2)

- **FR-011**: Survival MUST start with 3 lives and deal 5 easy, then 10 medium, then hard questions
  until the third wrong answer. No movie may repeat within a run. When a difficulty runs out early,
  the next question borrows from another difficulty, as Classic does.
- **FR-012**: Survival MUST NOT repeat a movie within a run. If no unused approved movie is left
  for the next question, the run MUST end as completed, with its score, XP and personal best
  counted normally. With the step 2 catalog (FR-025) that happens only when all 40 movies are
  dealt in one run.
- **FR-013**: The screen MUST show the lives left, the current score and the current combo during
  Survival, by text or symbol as well as color.

**Badges** (PRD section 5)

- **FR-014**: Step 2 MUST include 15 of the PRD's 18 badges: *Función de estreno*, *Cartelera
  llena*, *Doble función*, *Duro de vencer*, *Sin rasguños*, *No soy de Madrid*, *Traductor
  traicionero*, *Cinéfilo*, *Palomitas grandes*, *La secuela*, *El regreso*, *Final feliz*,
  *Maratón*, *Ni en inglés ni en español* and *Crítico de cine*. *Cinéfilo* needs 30
  different movies, so the 40-movie catalog can award it. *Permanencia voluntaria*,
  *Clásico de culto* and *Taquillazo* are not shown in step 2.
- **FR-015**: Badge conditions MUST be read as follows. *No soy de Madrid*: a question where Spain's
  title was among the choices and the player didn't pick it. *Traductor traicionero*: the player
  picked the literal translation. *Palomitas grandes* and *El regreso*: days as defined in Edge
  Cases. *La secuela*: a round beats an existing personal best in the same mode, so a first round
  doesn't count. *Final feliz*: 10 right in a row while on the last Survival life. *Maratón*: 50
  finished rounds of either mode. *Cinéfilo*: different movies answered right, across both modes.
  *Crítico de cine*: the owner marks one of this device's reports confirmed.
- **FR-016**: Every badge MUST have a name and a one-line condition in both Mexican Spanish and
  American English, approved by the owner. A badge is awarded once per device.

**Screens**

- **FR-017**: The start screen MUST offer Classic and Survival, along with the starting language,
  and show the player's level. On a first visit the game MUST be in Spanish with Spanish preselected.
- **FR-018**: The results screen MUST show, for the finished round: number correct, score, XP
  earned, level and progress to the next level, any level-up, any new badge, and whether it is a
  new personal best. It MUST offer "play again", "change mode or language" and "see progress".
- **FR-019**: A progress screen MUST show the player's level and XP, their personal best in each
  mode, and every step 2 badge as earned or not earned, with its condition.
- **FR-020**: The About page MUST say, in both languages, what the backend stores (a random device
  ID, answers, scores and progress), that progress belongs to this browser on this device, and that
  clearing the browser's data erases it (PRD section 9).

**Connection** (PRD F11, constitution Principle VI)

- **FR-021**: When the backend can't be reached, the game MUST say so in the interface language,
  keep the current question on screen, and retry without losing the player's answer. An answer MUST
  count exactly once however many times it is sent.
- **FR-022**: Reopening the game during an unfinished round MUST resume it at the current question
  with the same choices. Starting a new round MUST abandon the unfinished one, which earns nothing.

**Reports** (PRD F10)

- **FR-023**: "Report this title" on the reveal card MUST record the movie, the starting language,
  the device ID and the time on the backend with one tap, and confirm it to the player. The same
  device can report the same movie once.
- **FR-024**: The owner MUST be able to list open reports and mark each confirmed or dismissed,
  without changing code. A full catalog review tool (PRD F9) is not required in step 2.

**Catalog**

- **FR-025**: Before step 2 is released to players, the catalog MUST hold at least 40 approved
  movies: at least 12 easy, 14 medium and 14 hard. Every new movie goes through the same review as
  step 1 (two Mexico sources, owner approval of every title, constitution Principle I) and the same
  release check.
- **FR-026**: The release check MUST block a release that has fewer approved movies per difficulty
  than FR-025 requires, with a message naming the difficulty and the shortfall.

**Install**

- **FR-027**: The game MUST be installable to a phone's home screen with the label from PRD section
  12 ("Not Its Name" unless the owner changes it) and open full screen in portrait.

**Privacy and data**

- **FR-028**: The backend MUST store only the device ID, the rounds and answers, progress, badges
  and reports. The owner MUST be able to delete all data for a device ID and export all data.

### Out of Scope for Step 2

The daily challenge, daily streaks and the daily XP bonus; leaderboards and nicknames; sharing
results; decade and classification filters; posters and the TMDB import; the full 150-movie catalog (step 2 grows it to 40);
the catalog review tool (F9); recovery codes; sound; "titles I missed"; any login or account.
Answer times are recorded for step 3's leaderboard tie-break but not shown.

### Key Entities

- **Device**: a random ID created on first play. Owns every round, the progress and the badges below
  it. No personal information.
- **Round**: one Classic round or Survival run for one device: mode, starting language, the
  questions dealt in order, each answer with its time, lives left (Survival), status (in progress,
  finished or abandoned), score and XP awarded.
- **Answer**: the choice picked for one question, whether it was right, the source type of the pick,
  the points scored and the combo at that moment.
- **Progress**: a device's total XP, level, personal best per mode, rounds finished, and the counters
  badges need (Spain titles rejected, literal translations picked, days played).
- **Badge award**: a badge earned by a device, with when and in which round.
- **Report**: a movie reported by a device, with starting language, time and status (open, confirmed
  or dismissed).
- **Game config**: the tunable values in FR-010, versioned with the code.
- **Movie record**: unchanged from step 1. Only approved records are dealt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (step exit test)**: of 5 family players who finish at least one round, at least 3 come
  back unprompted and finish a round on at least 2 different days (US Eastern) within 2 weeks of
  receiving the link. The backend's records show this; nobody has to be asked.
- **SC-002**: in automated tests, no response the browser receives before an answer locks reveals
  the correct choice or any choice's source type, in either mode.
- **SC-003**: scoring tests reproduce the 2,825 Classic maximum and the 950 daily maximum from
  config, and every badge condition is covered by a test that earns it and one that just misses it.
- **SC-004**: the first question appears in under 3 seconds on a mid-range phone over 4G, including
  the first visit of the day when the backend may have been idle.
- **SC-005**: after the connection is cut and restored mid-question, the round resumes with no lost
  or double-counted answer, in 10 out of 10 trials.
- **SC-006**: a player's level, XP, personal bests and badges are the same after closing and
  reopening the game, in 10 out of 10 trials.
- **SC-007**: running the game costs $0 a month at the family's usage.
- **SC-008**: zero confirmed wrong Mexican titles, as in step 1, across all 40 or more movies.
- **SC-009**: the owner records how long reviewing the 20 or more new movies took, so the launch
  catalog size (150 in the PRD) can be confirmed before step 3.

## Assumptions

- Players are the same family audience as step 1, on their own devices, reached by the same link.
- The backend provider is chosen during planning. It must have a free tier that covers family use
  and allow a full data export (constitution, Platform constraints). A free tier that sleeps when
  idle is a risk to SC-004, so the plan must address cold starts.
- The step 1 catalog (20 approved movies: 8 easy, 8 medium, 4 hard) and its release check carry
  over and grow to 40 (FR-025). New movies are drafted with two Mexico sources each and approved by
  the owner one at a time, as in step 1. Approving or editing a movie still means editing
  `catalog/movies.yaml`; there is no TMDB import in step 2.
- Progress is per device. Clearing the browser loses it; the recovery code (a PRD "should have")
  comes after the must-haves, not in step 2.
- The level names for levels 2 to 9 and English names for every badge are drafted during planning
  and approved by the owner before release, as with the step 1 interface strings.
- Classic keeps its step 1 deal: 10 questions, 4 easy, 4 medium, 2 hard, easy to hard.
- The decisions the PRD marked "end of step 1" (launch catalog size and launch date) are recorded in
  the PRD before step 3 starts, not in this spec.

## Dependencies

- Step 1's exit test passed (go recorded 2026-12-27 in `playtest-results.md`).
- An owner decision on the backend provider, recorded in the PRD's decisions table when the plan
  picks one.
- Owner approval of level names, badge names and the About text in both languages.
- Owner review of at least 20 new movies (4 easy, 6 medium, 10 hard) before release to players.
