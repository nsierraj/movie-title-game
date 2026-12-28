# Research: Daily Challenge and Sharing

Step 2 decisions still apply ([../002-progression-survival/research.md](../002-progression-survival/research.md)).

## R1. Storing a daily attempt

**Decision**: a daily attempt is a `round` row with a new nullable column `daily_date`. Its `mode` column
stores `classic`, and `server/db.ts` turns any row with a `daily_date` into mode `daily` when it loads it,
so no other code sees the stored value.

**Rationale**: `round.mode` has `CHECK (mode IN ('classic', 'survival'))`, and SQLite can't alter a CHECK.
Changing it means rebuilding `round`, whose child tables use `ON DELETE CASCADE`, so dropping the old table
could delete live answers. Adding a column can't. Tested on local D1 with wrangler 4.177 on 2026-12-28:
existing round, question and answer rows were kept; a daily could sit beside an active Classic round; a
second daily for the same date and a second active Classic round were both refused.

**Alternatives**: rebuilding three tables (risk with no benefit to players); a separate attempt table with
its own answers (duplicates the whole answer, reveal and resume flow).

## R2. Choosing the day's movies

**Decision**: the first start on a date creates the challenge and stores it. For each difficulty, take movies
never used in a daily in random order, then those used longest ago (`orderPool`, already used by Classic).
Build the choices for both languages at the same time. Insert with `ON CONFLICT DO NOTHING` and read back,
so simultaneous first starts agree.

**Rationale**: no scheduled job to run or fail. Random choice matters because the repo is public: a list
calculated from the date would let anyone work out tomorrow's movies. Two easy movies a day from 12
gives a repeat after exactly 6 dates, which meets FR-003.

**Alternatives**: a seed derived from the date (predictable); a cron trigger (another moving part); an
owner-written calendar (daily work).

## R3. A movie loses approval during the day

**Decision**: when an attempt starts, compare the stored movies with the deployed catalog. Replace any that
are missing with another of the same difficulty, rebuild that question, and update the row only if it hasn't
changed since it was read. Attempts already started keep their own copy in `round_question`.

## R4. When a daily ends

**Decision**: the daily completes when its fifth answer locks, not when the player taps "See results".
`next` then returns the stored results, which it already does for a finished round.

**Rationale**: otherwise someone who answers all 5 and closes the browser would lose their streak. If the
request dies between the answer and the ending, a repeated `answer` or `next` finishes the job. The step 2
guards (`changes() = 1`) keep XP from being awarded twice.

## R5. Midnight, pausing and resuming

**Decision**:
- An attempt is *open* if it is active and its date is today or yesterday. `answer` and `next` refuse a
  closed one with `409 stale`.
- Starting today's daily marks older active ones `abandoned` in the same batch.
- Starting Classic or Survival abandons only active rounds without a `daily_date`.
- `/v1/session` resumes the open round with the latest activity, but never yesterday's daily: that one is
  offered on the start screen.
- The question screen gets a Pause button for dailies. Without one, the player can't reach the start
  screen, because an open round always resumes.

**Found while reading the code**: after `409 stale`, `App.tsx` reloads the session but only changes screens
from the start screen, so a player on a question stays stuck. Midnight makes this easy to reach, so this
slice fixes it.

## R6. Streak

**Decision**: calculate it from the dates of completed attempts; store nothing. The streak shown is the run
of consecutive dates ending today, or yesterday if today isn't done yet. The badge check uses the run
ending on the attempt's own date.

**Rationale**: a stored counter can drift. A device has at most 365 rows a year, so the query is cheap.

## R7. Testing time

**Decision**: the Worker accepts `now` in the request body only when `TEST_SEED_ENABLED` is `1`, the same
switch as `seed`. The page passes `?now=` along the same way. CI already fails a deploy that contains
the switch.

**Rationale**: midnight, streaks and daylight saving can't be tested without setting the clock, and this
works the same in Worker and browser tests.

## R8. Next midnight in US Eastern

**Decision**: search between now and 26 hours ahead for the moment `easternDay` changes. The server sends it
as a UTC time and the browser shows it in the player's own time zone.

**Rationale**: correct on 23- and 25-hour days with no offset table, and it follows `dayTimeZone`.

## R9. Sharing

**Decision**: a pure function builds the text from date, score, marks, language and link. It isn't given any
movie data, so it can't leak a title. Use `navigator.share({ text })` if present. If the player cancels, do
nothing. On any other failure copy to the clipboard, and if that fails show the text to select. The link is
part of the text, not a separate `url`, so apps that drop one of the two still show everything.

Marks are ✅ for right and ❌ for wrong: different symbols as well as different colors.

**Alternatives**: 🟩/🟥 (color only, against Principle VI); an image (out of scope).
