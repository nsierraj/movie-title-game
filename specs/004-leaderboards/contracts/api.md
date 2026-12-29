# Contract: API additions

Same rules as step 2: POST, `text/plain` JSON, device ID in the body.

## POST /v1/board

Request `{ kind: "daily" | "survival", from?: number }`. `from` is the number of rows already shown.

```ts
type BoardView = {
  kind: 'daily' | 'survival'
  period: string                       // the date, or the week's Monday
  closesAt: string                     // UTC
  rows: { rank: number; name: string; score: number; ms: number; you: boolean }[]  // up to 100
  more: boolean
  you: { rank: number; score: number; ms: number } | null
  best: number | null                  // Survival personal best; null on the daily board
  previous: { names: string[]; score: number } | null
}
```

## POST /v1/nickname

Request `{ name: string }`. Join, or change the name. Safe to repeat. Returns `{ nickname: string }`.

| Status | Code | When |
|---|---|---|
| 400 | `name-invalid` | length or characters |
| 400 | `name-not-allowed` | word filter |
| 409 | `name-taken` | another device has it |
| 403 | `name-blocked` | the owner blocked this device |
| 429 | `name-changes` | too many changes today |

## POST /v1/nickname/leave

Request `{}`. Returns `{}`. Safe to repeat.

A repeat of the same name changes nothing. A first join isn't a change; joining again after leaving is.

## Changed responses

- `me.player: { nickname: string | null; canJoin: boolean }`.
- `Results.board`: null for Classic and for boards already closed; otherwise
  `{ kind, counts: boolean, rank: number | null }`. `counts` is false for a daily finished after midnight. `rank`
  is null without a nickname.
