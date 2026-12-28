# Contract: Game API (Cloudflare Worker)

Base URL: `VITE_API_URL` (production: the Worker's `workers.dev` address). All bodies are JSON.
Every request except `POST /v1/devices` and `GET /v1/health` sends `X-Device-Id`. Unknown or
missing device → `401 {"error":"unknown-device"}`, and the browser then makes a new device.

CORS: origin `https://nsierraj.github.io` (and `http://localhost:*` locally), headers
`Content-Type, X-Device-Id`, methods `GET, POST, OPTIONS`, `Access-Control-Max-Age: 86400`.
Bodies over 2 KB are rejected with `413`.

## Shapes

```ts
type Lang = 'en' | 'es'
type LangTag = 'en-US' | 'es-MX' | 'es-ES'

// Before the answer locks: no `correct`, no `types`, no other titles.
type QuestionView = {
  roundId: string
  idx: number                 // 0-based
  total: number | null        // 10 for Classic, null for Survival
  prompt: { title: string; lang: LangTag; year: number; genre: string }
  choices: { text: string; lang: LangTag }[]   // exactly 4, display order
  hud: { score: number; combo: number; lives: number | null }
}

// After the answer locks.
type RevealView = {
  roundId: string
  idx: number
  picked: number              // 0..3
  correctIdx: number          // 0..3
  choices: { text: string; lang: LangTag; correct: boolean; types: SourceType[] }[]
  titles: { original: string; mexico: string; spain: string | null }
  movieId: string
  points: number
  hud: { score: number; combo: number; lives: number | null }
  roundOver: boolean
}

type Results = {
  roundId: string
  mode: 'classic' | 'survival'
  status: 'finished' | 'completed'
  correct: number
  answered: number
  score: number
  xp: number                  // earned this round
  level: LevelView
  levelUp: boolean
  personalBest: { previous: number | null; isNew: boolean }
  newBadges: string[]         // badge IDs
}

type LevelView = { level: number; xp: number; xpIntoLevel: number; xpForNext: number }

type Me = {
  level: LevelView
  best: { classic: number | null; survival: number | null }
  badges: { id: string; earned: boolean; awardedAt: string | null; progress?: { n: number; of: number } }[]
  unannounced: string[]       // badge IDs earned outside a round, e.g. film-critic
  activeRound: { roundId: string; mode: 'classic' | 'survival'; lang: Lang } | null
}
```

## Endpoints

| Method and path | Body | 200 response | Notes |
|---|---|---|---|
| `GET /v1/health` | | `{"ok":true,"catalog":40,"config":2}` | Used by the deploy smoke test. No device needed |
| `POST /v1/devices` | `{}` | `{"deviceId":"…"}` | Rate-limited per IP hash (`limits.devicesPerIpPerDay`) → `429 {"error":"too-many-devices"}` |
| `GET /v1/me` | | `Me` | Marks nothing. Call `POST /v1/me/announced` after showing `unannounced` |
| `POST /v1/me/announced` | `{"badges":["film-critic"]}` | `{}` | Sets `announced = 1` |
| `POST /v1/rounds` | `{"mode":"classic"\|"survival","lang":"en"\|"es"}` | `QuestionView` | Abandons any active round. `429 {"error":"too-many-rounds"}` past `limits.roundsPerDevicePerDay` |
| `GET /v1/rounds/current` | | `{"question":QuestionView}` or `{"reveal":RevealView}` or `{"results":Results}` or `{}` | Resume after reload (FR-022). `results` only for a round that ended in the last 10 minutes and hasn't been seen |
| `POST /v1/rounds/:id/answers` | `{"idx":n,"choice":0..3}` | `RevealView` | Idempotent: a repeat returns the stored reveal and HTTP 200. `409` if `idx` isn't the current question. `404` if the round isn't this device's |
| `POST /v1/rounds/:id/next` | `{"idx":n}` (the idx just revealed) | `{"question":QuestionView}` or `{"results":Results}` | Idempotent: a repeat returns the same question or results |
| `POST /v1/reports` | `{"roundId":"…","idx":n}` | `{"status":"recorded"\|"already-reported"}` | Only for a question already answered in this device's round. The server takes the movie and language from it, so a report can't name a movie the player wasn't shown |

## Errors

`{"error": code}` with these codes, each mapped to a locale key in the browser:

| HTTP | Code | Browser behavior |
|---|---|---|
| 401 | `unknown-device` | make a new device, return to start |
| 404 | `not-found` | return to start |
| 409 | `stale` | `GET /v1/rounds/current` and show what it returns |
| 413 | `too-large` | treated as a bug; shown as `net.error` |
| 429 | `too-many-rounds`, `too-many-devices` | show `net.tooMany` |
| 503 | `daily-limit` | show `net.dailyLimit`; no automatic retry |
| network error or 5xx | | retry with backoff, show `net.offline` (research R10) |

## No-leak rule (constitution Principle IV, workflow gate)

The Worker tests assert the exact key sets:

- **`QuestionView`**: `roundId, idx, total, prompt{title, lang, year, genre}, choices[{text, lang}],
  hud{score, combo, lives}`, and nothing else.
- **No answer data before the lock**: no `movieId`, `correct`, `types`, `titles` or `difficulty`
  appears in any response sent before the answer for that `idx` locks. That covers `POST /rounds`,
  `GET /rounds/current` and `POST /next`.
- **Bundle**: `dist/` contains no approved Mexican or original title from the real catalog
  (`leak.spec.ts`).

## Test-only behavior

When the Worker variable `TEST_SEED_ENABLED` is `"1"` (local `wrangler dev` and Worker tests only),
`POST /v1/rounds` accepts `"seed": n` for a repeatable deal. Production ignores the field.
