# Playtest results: 002 Progression and Survival (T086)

Exit test for step 2, per [quickstart.md](./quickstart.md) section 5. Link:
https://nsierraj.github.io/movie-title-game/

## How to run it

1. Send the link to the same 5 family members as in step 1. Don't send reminders or prompts.
2. Date sent: **2026-12-28**. It is day 1 of 14, so day 14 is 2027-01-10.
3. After day 14, run `npm run owner -- exit-test --since <date sent> --exclude <start of your device ID>`.
   Repeat `--exclude` for each of your own devices.
4. Match devices to players by their first-seen dates. One player can have two devices, for example
   Safari and the iPhone home-screen icon. Count days played on either one, and a day on both once.
5. Fill in the tables. Use P1 to P5, never names or device IDs: this repo is public.

## Ended early, 2026-12-31

The owner ended the playtest on day 4 of 14 to reset the database for real players. **Result: unfinished, neither pass
nor fail.** Up to then, leaving out the owner's devices, 6 devices had finished a round and 1 of them had played on 2
different days (target: 3 of 5 people). Devices weren't matched to players, so the table below stays empty. Later
numbers count from the reset date.

## Results

| Player | Devices matched | Days with a finished round | 2 or more days? |
|---|---|---|---|
| P1 | | | |
| P2 | | | |
| P3 | | | |
| P4 | | | |
| P5 | | | |

## Verdict

| Criterion | Target | Result |
|---|---|---|
| SC-001 came back | 3 or more of 5 finished a round on 2 or more different days | |
| SC-008 | see [spec.md](./spec.md) | |

**Go / no-go for step 3:**

**Notes:**

- Private family groups (010) went live during the playtest, on 2026-12-30. A group could bring players back by
  itself, so compare the days before and after that date.
- Hints (011) went live the same day, 2026-12-30.
