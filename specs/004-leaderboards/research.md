# Research: Leaderboards and Nicknames

## R1. Boards are queries, not stored entries

- **Decision**: compute a board from `round` and `answer` rows when it is opened.
- **Rationale**: scores can't drift from the rounds that earned them, and joining late, changing a name,
  leaving and deletion need no extra work.
- **Alternatives**: an entry table written when a round ends (faster to read, but a second copy of every
  score to keep right).

## R2. A board closes on the first request after its closing time

- **Decision**: `/v1/session`, `/v1/board`, `/v1/nickname` and `/v1/nickname/leave` first record any closed
  board that has no row in `board`. It looks back 35 days for dailies (5 at a time, newest first) and 4 weeks
  for Survival. The insert is `ON CONFLICT DO NOTHING`, so racing requests record it once.
- **Rationale**: a player can only see the badge by opening the game, and names change only through these
  routes, so the result equals one computed at midnight.
- **Consequence**: if nobody opens the game for 4 weeks, older boards award nothing. An owner removal between
  closing and the next visit changes that result.
- **Alternatives**: a cron trigger. It works on the free plan but adds something else to test and watch.

## R3. Only players who joined before closing count

- **Decision**: a closed board counts a player only if `joined_at` is before its closing time.
- **Rationale**: joining today can't win yesterday's board, and boards from before the release award
  nothing (FR-024), in whatever order they are recorded.

## R4. Which rounds count

- **Daily**: `daily_date` is the board's date, status `finished`, and `day` (the date it ended) is the same.
- **Survival**: `mode = 'survival'`, `daily_date IS NULL`, status `finished` or `completed`, and `day` inside the
  Monday to Sunday week.
- **Time**: the sum of `answer.ms`, already recorded since step 2. It runs from the question being shown to the
  answer arriving, and keeps running during a pause.

## R5. Nickname identity

- **Decision**: letters must be Latin script, so look-alike letters from other alphabets can't copy a name. The
  uniqueness key is the name without accents, capitals, spaces or punctuation, under a UNIQUE index.
- **Limits**: joining for the first time is free; every later change that day counts, including rejoining.

## R6. Word filter

- **Decision**: two hand-made lists. Distinct words match anywhere, even inside another word or spaced out.
  Short or ambiguous ones match only as a whole word. Each letter also matches its usual digit and repeats.
- **Rationale**: it needs no dependency and stays on the server. The owner can edit one file.
- **Limit**: no list catches everything. The owner's removal command is the real safeguard.

## R7. No identity in responses

- **Decision**: rows are built field by field in `server/routes/board.ts`: rank, name, score, ms and `you`.
  A Worker test fixes the exact key set and searches the response for device IDs.
