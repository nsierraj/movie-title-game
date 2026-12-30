# API contract: hints

`QuestionView` (002 contracts/api.md) gains:

| Field | Meaning |
|---|---|
| `hintsLeft` | Hints left in the round, or `null` in the daily, which has none |
| `removed` | Positions in `choices` the hint took out; `[]` without one |

`RevealView` gains `hinted`: true if this question used a hint.

## POST /v1/rounds/hint

Body: `deviceId`, `roundId`, `idx`. Reply: the `QuestionView` with `removed` filled in. A repeat returns the same one.

| Error | When |
|---|---|
| 400 `bad-request` | The daily, or `idx` isn't a whole number |
| 404 `not-found` | Not this device's round |
| 409 `stale` | Not the current question, already answered, or no hints left |

`POST /v1/rounds/answer` with a removed position: 400 `bad-request`.
