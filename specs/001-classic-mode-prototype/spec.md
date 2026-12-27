# Feature Specification: Classic Mode Prototype (Build Step 1)

**Feature Branch**: none (no branch hook installed; work is on `main`)

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "build step 1: Classic mode, 20 movies, no backend"

**Sources**: `movie-title-game-prd.md` v1.3 (sections 3, 4, 6, 8, 13; F1, F3, F4),
`starter-catalog-20-movies.md`, constitution v1.0.0

## Clarifications

### Session 2026-12-27

- Q: What should the step 1 results screen show? → A: The number correct out of 10 only. No
  points, combos, XP, levels, badges or personal best.
- Q: Should step 1 questions show posters? → A: No. Prompts show title, year and genre only.
- Q: What is the step 1 exit test pass mark? → A: At least 3 of the 5 family playtesters ask for
  another round without being prompted.
- Q: Which language variants does the game use? → A: Only Mexican Spanish and American English.
  This covers all interface text and all written-for-the-game titles (literal, invented and
  translated-back). Spain's real titles stay as game content and are labeled "In Spain".
- Q: Does the Spanish interface address the player as tú or usted? → A: Tú.

## Purpose

Build step 1 exists to answer one question before anything else gets built: is the content fun?
Five family members play Classic rounds drawn from up to 20 owner-approved movies. The project
moves to step 2 only if the playtest passes (see SC-001). Everything that does not help answer
that question is out of scope.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play a Classic round (Priority: P1)

A family member opens the link the owner sent, picks English or Spanish, and plays 10 questions.
Each question shows a movie in their language and four title choices in the other language. They
tap one, it locks, and a reveal card shows what the movie is really called in each country and
where every wrong choice came from. After 10 questions they see how many they got right and can
play again.

**Why this priority**: this is the whole prototype. Without it there is nothing to playtest.

**Independent Test**: a person with the link and no instructions can finish a 10-question round
in either language and see a results screen.

**Acceptance Scenarios**:

1. **Given** the player opens the game for the first time, **When** the start screen loads,
   **Then** it offers English and Spanish as starting languages, each labeled in its own
   language.
2. **Given** the player picked English, **When** a question appears, **Then** the prompt shows
   the original title, year and genre in English, and the four choices are Spanish titles.
3. **Given** the player picked Spanish, **When** a question appears, **Then** the prompt shows
   the Mexican title, year and genre in Spanish, and the four choices are original English
   titles.
4. **Given** a question is on screen, **When** the player taps a choice, **Then** the answer
   locks immediately, further taps on the choices have no effect, and the reveal card appears.
5. **Given** the reveal card is showing, **When** the player reads it, **Then** it shows the
   original title, the Mexican title and the Spain title (or says Spain kept the original), marks
   the player's choice as right or wrong, and labels each wrong choice with its source type
   (similar real movie, literal translation, Spain's title or invented).
6. **Given** the 10th reveal card is showing, **When** the player continues, **Then** a results
   screen shows the number correct out of 10 and offers to play again or change the starting
   language.

---

### User Story 2 - Starting language is remembered (Priority: P2)

A returning player lands in the language they used last time, and can switch at any time from the
start or results screen.

**Why this priority**: the playtest is about coming back for another round. Making a returning
player choose again adds friction, but the game works without this.

**Independent Test**: finish a round in Spanish, close and reopen the game on the same device, and
the start screen is in Spanish with Spanish preselected.

**Acceptance Scenarios**:

1. **Given** the player last played in Spanish on this device, **When** they reopen the game,
   **Then** the interface is in Spanish and Spanish is the preselected starting language.
2. **Given** the player is on the start screen, **When** they switch language, **Then** every
   interface string switches at once, with no mixed-language text other than the titles being
   tested and the language picker.
3. **Given** the player is on the results screen, **When** they choose "Change language",
   **Then** they return to the start screen with their current language preselected, and can
   switch there.

---

### User Story 3 - Owner releases only approved movies (Priority: P1)

The owner marks movies approved in the catalog review. Only those movies appear in the game, and
each one is checked against the wrong-answer rules before it can ship.

**Why this priority**: the constitution makes title accuracy non-negotiable (Principle I). One
wrong Mexican title in front of the family would undermine the whole playtest.

**Independent Test**: approve 12 of the 20 starter movies, release, play several rounds, and
confirm none of the other 8 ever appear; then introduce a rule violation in one record and
confirm the release is blocked.

**Acceptance Scenarios**:

1. **Given** a movie is not marked approved, **When** any round is dealt, **Then** that movie
   never appears, as a prompt or as a choice source.
2. **Given** an approved record has a wrong choice that matches one of the movie's valid titles,
   **When** the release check runs, **Then** it fails and names the movie, the starting language
   and the rule broken.
3. **Given** all approved records pass the check, **When** the release check runs, **Then** it
   passes for every movie in both starting languages.

---

### User Story 4 - Fresh movies across repeat rounds (Priority: P3)

A player who plays several rounds in a row sees movies they haven't seen recently before seeing
repeats.

**Why this priority**: with 20 movies and 10 per round, repeats start in round 3. Showing the
least recently seen first keeps the third and fourth rounds interesting, but the playtest still
works without it.

**Independent Test**: play two rounds back to back on one device and confirm the second round
contains no movie from the first, as long as enough approved movies exist at each difficulty.

**Acceptance Scenarios**:

1. **Given** the player has finished one round, **When** they start another on the same device,
   **Then** movies they haven't seen are chosen before seen ones within each difficulty.
2. **Given** every movie at a difficulty has been seen, **When** a round needs that difficulty,
   **Then** the least recently seen movies come back first.

---

### Edge Cases

- **Fewer than 20 approved movies**: rounds still work as long as at least 10 movies are
  approved. If fewer than 10 are approved, the game cannot be released, and the release check
  says so.
- **Difficulty shortage**: if the approved set can't supply 4 easy, 4 medium and 2 hard, the round
  fills the gap from the nearest available difficulty and keeps the easy-to-hard order.
- **Two wrong-answer types produce the same text** (Home Alone: literal and Spain are both *Solo
  en casa*): it appears once.
- **Spain kept the original title or shares Mexico's** (Pulp Fiction, Brokeback Mountain): no
  Spain choice, and the reveal card says Spain kept the original.
- **Only three wrong choices exist for a starting language**: all three are used.
- **A record pins which wrong-answer types to use** (Eternal Sunshine, where length would give the
  answer away): the pinned types are always used.
- **Two movies share a title in some country** (a 1971 Spanish film is also *La novicia
  rebelde*): the year on the prompt settles it; no special handling.
- **Player reloads or closes mid-round**: the unfinished round is discarded and a new round starts
  next time. No partial results are kept.
- **Connection drops mid-round**: the round continues to the end, because nothing in a round
  depends on reaching a server after it starts.
- **Double tap or very fast taps**: only the first tap counts.
- **Very long titles**: long titles wrap and stay fully readable on a phone in portrait; nothing
  is cut off.

## Requirements *(mandatory)*

### Functional Requirements

**Round structure**

- **FR-001**: The game MUST offer one mode, Classic: 10 questions per round, dealt as 4 easy,
  4 medium and 2 hard, in easy-to-hard order, with movies chosen at random within each difficulty.
- **FR-002**: A movie MUST NOT appear more than once in the same round.
- **FR-003**: Within each difficulty, the game MUST prefer movies this device hasn't shown, then
  the least recently shown.

**Language**

- **FR-004**: The player MUST be able to choose English or Spanish as the starting language before
  each round. The interface, prompt and choices MUST all follow that choice (PRD F1).
- **FR-005**: The game MUST remember the last starting language on the device and preselect it.
- **FR-006**: Every interface string, including genre names, status messages and screen-reader
  labels, MUST exist in both American English and Mexican Spanish. No other variant is used.
  Spanish copy addresses the player as tú. English copy uses US spelling and vocabulary.
- **FR-006a**: Titles written for the game MUST follow the same two variants. That covers literal
  translations and invented titles in both languages, and Spain's titles translated back into
  English. Spanish ones use Mexican wording (for example *La cruda*, not *La resaca*), and English
  ones use American wording. Spain's real titles are the only Castilian Spanish text in the game.
  They appear only as the Spain wrong-answer type and on the reveal card's "In Spain" line.

**Questions and choices**

- **FR-007**: The prompt MUST show the title in the starting language, the release year and the
  genre. Step 1 shows no posters.
- **FR-008**: Each question MUST show exactly four choices in random order: the correct title in
  the other language and three wrong choices drawn from the record's similar-movie, literal,
  Spain and invented options for that starting language.
- **FR-009**: Wrong choices MUST follow the PRD section 3 rules: never a valid title for the same
  movie, duplicates count once, no Spain choice when Spain kept or shares the title, and pinned
  types are always used.
- **FR-010**: The answer MUST lock on the first tap or key press, and later input on the same
  question MUST be ignored.

**Reveal and results**

- **FR-011**: After each answer the reveal card MUST show: whether the player was right; the
  original, Mexican and Spain titles; and the source type of each wrong choice (PRD F4).
- **FR-012**: The results screen MUST show the number correct out of 10 and offer "play again"
  and "change language". It MUST NOT show points, combos or any saved best score.

**Catalog and release**

- **FR-013**: Only catalog records marked approved by the owner MUST be playable. Unapproved,
  dropped and draft records MUST NOT be included in what players can load.
- **FR-014**: A release check MUST run every approved record through FR-008 and FR-009 in both
  starting languages, and confirm at least 10 approved movies exist. Release MUST be blocked if
  any check fails, with a message naming the movie, language and rule (PRD F3).
- **FR-015**: Approving or editing a record MUST be possible by editing the catalog file
  (`catalog/movies.yaml`), so
  the owner doesn't need to change game logic. A dedicated review tool (PRD F9) is not required in
  step 1.

**Access and accessibility**

- **FR-016**: The game MUST be reachable from a shareable link on phone and desktop browsers, and
  laid out for portrait on phones.
- **FR-017**: A full round MUST be playable by keyboard alone.
- **FR-018**: Every title and interface string MUST be marked with its language variant so screen
  readers pronounce it correctly whatever the interface language: American English (`en-US`) or
  Mexican Spanish (`es-MX`). Spain's real titles are marked Spanish from Spain (`es-ES`).
- **FR-019**: Right and wrong MUST be shown by text or symbol as well as color.

**Privacy**

- **FR-020**: The game MUST NOT ask for any personal information and MUST NOT send answers, results
  or identifiers anywhere. Only the starting language and the recently seen movies are kept, on the
  player's own device.

**Reporting**

- **FR-021**: The reveal card MUST offer a one-tap "Report this title" (constitution Principle I). It
  opens the device's share sheet, or copies to the clipboard and confirms where sharing isn't
  available. The text is prefilled, in the interface language, with the movie ID, the starting
  language and the Mexican title. The game itself sends nothing, so FR-020 still holds.

### Out of Scope for Step 1

Survival and the daily challenge; points, combos, XP, levels, badges and personal bests (step 2);
leaderboards, nicknames and sharing; posters and any TMDB import (which also removes the need for
TMDB attribution in step 1); decade and classification filters; a server-side report queue
(PRD F10 arrives with the backend in step 2; step 1 uses FR-021); the catalog review tool (F9); recovery
codes, sound and "titles I missed"; installing to the home screen; any backend or account.

### Key Entities

- **Movie record**: one approved movie. Original title, Mexican title, Spain title (or "kept
  original"), year, genre, US rating, difficulty, wrong-choice options for each starting language
  (each with its source type), optional pinned types, the sources behind the Mexican title, and approval status.
- **Choice**: a title shown as an option. Its text, its language, and whether it is correct or
  which source type it came from.
- **Question**: one movie in one starting language, with its four choices in display order.
- **Round**: 10 questions, the starting language, and the player's answer for each.
- **Device memory**: the last starting language and the movies recently shown on this device,
  with when each was shown.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (step exit test)**: of 5 family members who play at least one round, at least
  3 ask for another round without being prompted.
- **SC-002**: a first-time player reaches the first question within 30 seconds of opening the
  link, with no instructions.
- **SC-003**: the first question appears in under 3 seconds on a mid-range phone over 4G.
- **SC-004**: 100% of approved movies pass the release check in both starting languages.
- **SC-005**: zero confirmed wrong Mexican titles during the playtest.
- **SC-006**: at least one playtester finishes a full round using only a keyboard or only a screen
  reader, without help.
- **SC-007**: the owner records how long reviewing the 20 starter records took, so the launch
  catalog size can be decided (PRD section 12).
- **SC-008 (informational)**: the average playtest score is noted against the PRD's 6-to-7-of-10
  target. It is not an exit gate in step 1, but a result far outside 5 to 8 means difficulty
  ratings need adjusting before step 2.

## Assumptions

- The movies come from `starter-catalog-20-movies.md`. The owner approves each one there; some may
  be dropped (Some Like It Hot, Brokeback Mountain and Cruel Intentions are flagged), so fewer than
  20 may ship.
- Playtesters are 5 family members who receive a link from the owner. They may be on different
  devices and in different places, so the game must be reachable online rather than run from the
  owner's computer.
- With no backend, the answers ship to the browser. The constitution allows this for step 1
  (Principle IV exception) because nothing is saved that anyone could cheat.
- The owner, a native Mexican Spanish speaker, checks the wording of every literal, invented and
  translated-back title, and every interface string, for Mexican Spanish and American English
  during approval. No automated dialect check is planned.
- Playtest results (who asked for another round, scores, feedback) are gathered by the owner in
  person or by message, not by the game.
- R-rated movies and titles are allowed, per the PRD. The owner removes anything unsuitable for the
  family during approval.
- US rating is stored on each record for later filters but is not shown in step 1.

## Dependencies

- Owner approval of at least 10 starter movies, covering the 4 easy, 4 medium, 2 hard mix as far as
  possible.
- No dependency on TMDB in step 1. Reading TMDB's API terms remains a prerequisite for step 2's
  catalog import.
