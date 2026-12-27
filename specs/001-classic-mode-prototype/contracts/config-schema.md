# Contract: Game config (`config/game.yaml`)

This one file holds every value the owner can tune (constitution Principle V). Step 1 needs only
the keys below; step 2 adds `scoring`, `combo`, `xp`, `levels` and `badges`.

```yaml
version: 1
classic:
  questionsPerRound: 10
  mix: { easy: 4, medium: 4, hard: 2 }        # must sum to questionsPerRound
  borrowOrder:                                 # where a short difficulty borrows from
    easy: [medium, hard]
    medium: [easy, hard]
    hard: [medium, easy]
choices:
  perQuestion: 4                               # 1 correct + (perQuestion - 1) wrong
lengthWarning: { min: 0.6, max: 1.6 }          # ratio of correct length to avg wrong length
release:
  minApproved: 10
```

## Rules (checked at build)

- The `mix` values are whole numbers of 0 or more, and they sum to `questionsPerRound`.
- `borrowOrder` lists the other two difficulties for each difficulty, with no repeats.
- `perQuestion` is 4 in step 1. The PRD fixes the number of choices, and the catalog has at most
  four wrong-answer types.
- `lengthWarning.min` is greater than 0 and less than 1, which is less than `lengthWarning.max`.
- Tests read their expected values from this file, not from numbers written into the tests.
