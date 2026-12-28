# Contract: Game config, step 2 additions (`config/game.yaml`)

Extends [../../001-classic-mode-prototype/contracts/config-schema.md](../../001-classic-mode-prototype/contracts/config-schema.md).
`version` goes to 2. The sections and rules from step 1 still apply, except that
`release.minApproved` is replaced.

```yaml
version: 2
# classic, choices, lengthWarning: unchanged from step 1
release:
  minPerDifficulty: { easy: 12, medium: 14, hard: 14 }   # replaces minApproved (spec FR-025)
scoring:
  points: { easy: 100, medium: 150, hard: 200 }
combo:                       # the multiplier for the highest row whose `from` <= right answers in a row
  - { from: 1, x: 1 }
  - { from: 3, x: 1.5 }
  - { from: 6, x: 2 }
  - { from: 9, x: 3 }
xp:
  scoreDivisor: 10           # XP = floor(score / 10)
levels:
  costBase: 100              # leaving level n costs costBase × n XP
  names:                     # index 0 = level 1. Levels past the list reuse the last name [Proposed 2–9]
    - { en: Popcorn Seller, es: Palomero }
    - { en: Ticket Seller, es: Taquillero }
    - { en: Usher, es: Acomodador }
    - { en: Projectionist, es: Proyeccionista }
    - { en: Extra, es: Extra }
    - { en: Stunt Double, es: Doble de acción }
    - { en: Screenwriter, es: Guionista }
    - { en: Supporting Actor, es: Actor de reparto }
    - { en: Movie Star, es: Estrella }
    - { en: Director, es: Director }
survival:
  lives: 3
  sequence:                  # questions by position; the last entry repeats until the run ends
    - { difficulty: easy, count: 5 }
    - { difficulty: medium, count: 10 }
    - { difficulty: hard, count: null }
daily:                       # not playable in step 2; used only by the 950 regression test
  mix: { easy: 2, medium: 2, hard: 1 }
dayTimeZone: America/New_York
limits:
  roundsPerDevicePerDay: 100
  devicesPerIpPerDay: 20
badges:                      # names and conditions live in the locale files: badge.<id>.name / .condition
  - { id: opening-night, rule: roundsFinished, n: 1 }
  - { id: full-marquee, rule: perfectClassic }
  - { id: double-feature, rule: bothLanguages }
  - { id: hard-to-beat, rule: survivalCorrect, n: 25 }
  - { id: not-a-scratch, rule: survivalFlawlessStart, n: 15 }
  - { id: not-from-madrid, rule: spainRejected, n: 25 }
  - { id: lost-in-translation, rule: literalPicked, n: 10 }
  - { id: movie-buff, rule: distinctMoviesCorrect, n: 100 }
  - { id: large-popcorn, rule: classicRoundsOneDay, n: 5 }
  - { id: the-sequel, rule: beatPersonalBest }
  - { id: the-return, rule: returnAfterDays, n: 14 }
  - { id: happy-ending, rule: lastLifeStreak, n: 10 }
  - { id: marathon, rule: roundsFinished, n: 50 }
  - { id: lost-both-ways, rule: zeroClassic }
  - { id: film-critic, rule: reportConfirmed }
```

## Rules (checked at build)

- **Scoring**: `scoring.points` has a positive whole number for every difficulty.
- **Combo**:
  - `combo` is sorted by `from`, starts at `from: 1`, and each `x` is at least the one before.
  - A perfect Classic round, worked out from `classic.mix`, `scoring` and `combo` in easy-to-hard
    order, scores **2,825**. A perfect round with `daily.mix` scores **950**. Both are fixed
    regression checks (constitution Principle V). Changing either total means the owner updates
    the PRD and these numbers together.
- **Levels**:
  - `levels.names` has at least one entry.
  - Every entry has a non-empty `en` and `es`, and they are checked like locale strings: American
    English, and Mexican Spanish addressing the player as tú.
- **Survival**:
  - Every `sequence` count is a positive whole number, except the last entry, which is `null`.
  - `survival.lives` is at least 1.
- **Badges**:
  - Each `badges[].id` is unique and has `badge.<id>.name` and `badge.<id>.condition` in both
    locale files.
  - Each `rule` is one of those listed below, and `n` is present exactly when the rule takes a
    number.
- **Release**: each `release.minPerDifficulty` value is at least that difficulty's value in
  `classic.mix`.

## Badges

Each badge is evaluated when a round ends (finished or completed), except `reportConfirmed`, which
the owner's confirm script awards. "Before" and "after" mean Progress before and after this round
is added.

| Rule | Earned when | Earns it (test) | Just misses (test) |
|---|---|---|---|
| `roundsFinished` n | after.rounds_finished ≥ n | the nth finished round | the (n−1)th; an abandoned round |
| `perfectClassic` | a Classic round with every answer right | 10 of 10 | 9 of 10 |
| `bothLanguages` | finished rounds exist in `en` and `es` | first `es` round after `en` | two `en` rounds |
| `survivalCorrect` n | ≥ n right in one Survival run | 25 right, then 3 misses | 24 right |
| `survivalFlawlessStart` n | the first n answers of a Survival run all right | 15 right, then a miss | a miss at question 15 |
| `spainRejected` n | after.spain_rejected ≥ n | the 25th rejection | 24; a question with no Spain choice doesn't count |
| `literalPicked` n | after.literal_picked ≥ n | the 10th literal pick | a pick that is both literal and Spain counts once as literal (Home Alone) |
| `distinctMoviesCorrect` n | distinct movies answered right ≥ n | 100 distinct | the same movie right twice counts once |
| `classicRoundsOneDay` n | ≥ n Classic rounds finished on one US Eastern day | 5 on one day | 4 before midnight and 1 after |
| `beatPersonalBest` | this round's score > the mode's previous best, and a previous best exists | second round higher | first round ever; equal score |
| `returnAfterDays` n | days between the previous finished round's day and this one ≥ n | 14 days | 13 days; tested across a daylight saving change |
| `lastLifeStreak` n | n right in a row while `lives_left` = 1 in Survival | 10 right on the last life | 9, then a miss |
| `zeroClassic` | a finished Classic round with 0 right | 0 of 10 | 1 of 10; an abandoned round |
| `reportConfirmed` | the owner confirms one of this device's reports | confirm | dismiss |

The "earns it" and "just misses" columns are the required test cases (spec SC-003).
