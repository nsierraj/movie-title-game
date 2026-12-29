# Quickstart and Validation

**Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

## 1. Run locally

```sh
npm run dev:api     # Worker and local D1 on :8787, test catalog
npm run dev         # page on :5173
```

Open `http://localhost:5173/movie-title-game/`. Add `?now=2027-01-05T17:00:00Z` to set the date.

1. Start the daily, answer 2, reload: question 3 (or its reveal) returns.
2. Pause, play a Classic round, then continue the daily.
3. Finish, and confirm the card shows the result and Share.
4. Open the same day in a private window: same movies, same choices.
5. Change `now` to the next day, finish again: the streak is 2.

## 2. Automated checks (CI)

| Command | Proves |
|---|---|
| `npm test` | 60 dates have the right mix with no repeat within 6 days (SC-001); streaks over gaps, daylight saving and year end (SC-007); 145 XP (SC-004); share text (SC-005); both badges earned and just missed; locale parity |
| `npm run test:worker` | Same challenge for two devices; one attempt despite language, tabs and races (SC-002); resume (SC-003); finishing after midnight and closing; pausing; a removed movie; no leak (SC-008); migration keeps step 2 rows (FR-025); owner SQL |
| `npm run test:e2e` | Play, pause, resume, share by share sheet, copy and manual fallback; keyboard; axe on every card state |
| `npm run catalog`, `npm run build && npm run size` | Config version 3 passes; 50 KB budget; no titles in `dist/` |

## 3. Before merging (owner)

1. Approve or edit every value in [locale-keys.md](./contracts/locale-keys.md), including the shared text.
2. Save a copy of the live database: `npm run owner -- export`.

## 4. After the deploy (owner)

| # | Check | Pass when |
|---|---|---|
| 1 | Existing progress (FR-025) | Your level, XP, bests and badges are unchanged |
| 2 | Share from an iPhone and an Android phone (SC-006) | The share sheet opens and the message arrives complete, in 2 taps |
| 3 | Share from a desktop browser | It opens a share sheet, or says the text was copied |
| 4 | Two people, same day and language | Same 5 movies in the same order |
| 5 | Speed (SC-009) | First daily question in under 3 s on throttled 4G |
| 6 | Next day | A new challenge, and the streak grows |
