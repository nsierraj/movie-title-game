# Contract: API changes

Extends [../../002-progression-survival/contracts/api.md](../../002-progression-survival/contracts/api.md).
Same transport, errors and no-leak rule.

## `POST /v1/daily`: start or resume

Request: `{ deviceId, date, lang }`. `date` is the one the page is offering, from `me.daily`.

| Case | Response |
|---|---|
| `date` is today, no attempt yet | Creates it: `{ question }` |
| Attempt open (today's or yesterday's) | `{ question }` or `{ reveal }`, in the attempt's own language; `lang` is ignored |
| Attempt finished | `{ results }` |
| Any other date, or a closed attempt | `409 stale` |
| Bad `lang` or `date` format | `400 bad-request` |

Safe to repeat. `POST /v1/rounds` still refuses `mode: 'daily'` with `400`.

## Changed shapes

```ts
type DailyMarks = boolean[]                 // 5 entries, question order; only after completion

type Results = {
  // as before, except:
  mode: 'classic' | 'survival' | 'daily'
  personalBest: { previous: number | null; isNew: boolean } | null   // null for the daily
  daily: { date: string; marks: DailyMarks; streak: number } | null  // null for other modes
}

type Me = {
  // as before, plus:
  daily: {
    date: string                            // today, US Eastern
    status: 'available' | 'in-progress' | 'completed'
    lang: Lang | null                       // the attempt's language, once started
    nextAt: string                          // UTC time of the next reset
    result: { score: number; correct: number; marks: DailyMarks } | null
    unfinished: string | null               // yesterday's date, if that attempt is still open
    streak: { days: number; doneToday: boolean }
  }
}
```

`QuestionView` and `RevealView` gain `mode: 'classic' | 'survival' | 'daily'`, so the page can offer Pause. A
daily has `total: 5` and `hud.lives: null`.

## Changed behavior

- `/v1/rounds`: abandons only an active Classic or Survival round.
- `/v1/rounds/answer`: on a daily's last question it also completes the attempt.
- `/v1/rounds/answer` and `/next`: `409 stale` for a closed daily.
- `/v1/session`: `current` follows [research R5](../research.md).
- **Test only**: with `TEST_SEED_ENABLED=1`, any request may carry `now` (ISO time), and `/v1/daily` may
  carry `seed`, used only if that request creates the challenge.

## No-leak additions

- `me.daily` never holds a movie ID, title or future date.
- The existing key-set test runs on every pre-lock daily response, in both languages.
