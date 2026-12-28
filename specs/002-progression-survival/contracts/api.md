# Contract: Game API (Cloudflare Worker)

Base URL: `VITE_API_URL` (production: the Worker's `workers.dev` address).

**Requests avoid CORS preflights** (research R12). Every call except `GET /v1/health` is a `POST`
with `Content-Type: text/plain;charset=UTF-8` and no custom headers, so browsers send it as a
"simple" cross-origin request with no extra preflight round trip. The body is JSON text. The
device ID travels in the body as `deviceId`, never in a URL, cookie or header.

**CORS response headers**: `Access-Control-Allow-Origin` set to `https://nsierraj.github.io` (and
`http://localhost:*` locally). Requests from other origins get no CORS header. Bodies over 2 KB are
rejected with `413`. An unknown or missing `deviceId` on any route except `/v1/session` gets
`401 {"error":"unknown-device"}`. The browser then calls `/v1/session` again.

## Shapes

```ts
type Lang = 'en' | 'es'
type LangTag = 'en-US' | 'es-MX' | 'es-ES'

// Before the answer locks: no `correct`, no `types`, no other titles, and every choice has the
// same language tag (the answer language: es-MX for an English start, en-US for a Spanish start),
// so a Spain title (es-ES) can't be told apart before the lock.
type QuestionView = {
  roundId: string
  idx: number                 // 0-based
  total: number | null        // 10 for Classic, null for Survival
  prompt: { title: string; lang: LangTag; year: number; genre: string }
  choicesLang: LangTag        // one tag for all four choices
  choices: string[]           // exactly 4 texts, display order
  hud: { score: number; combo: number; lives: number | null }
}

// After the answer locks. Each choice now carries its real tag (es-ES for Spain's title).
type RevealView = {
  roundId: string
  idx: number
  total: number | null        // as in QuestionView
  prompt: QuestionView['prompt'] // the same prompt, so a reload on the reveal can redraw it
  picked: number              // 0..3
  correctIdx: number          // 0..3
  choices: { text: string; lang: LangTag; correct: boolean; types: SourceType[] }[]
  titles: { original: string; mexico: string; spain: string | null }
  movieId: string
  points: number
  hud: { score: number; combo: number; lives: number | null }
  roundOver: boolean          // `next` will return results: last Classic question, no lives left, or every movie dealt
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
}

type Current =
  | { question: QuestionView }
  | { reveal: RevealView }
  | { results: Results }      // no active round, and the latest ended in the last 10 minutes; returned once (Round.results_seen)
  | {}
```

## Endpoints

| Method and path | Body | 200 response | Notes |
|---|---|---|---|
| `GET /v1/health` | | `{"ok":true,"catalog":40,"config":2}` | Deploy smoke test |
| `POST /v1/session` | `{"deviceId"?: "…"}` | `{"deviceId":"…","me":Me,"current":Current}` | The one startup call. It makes a new device when `deviceId` is missing or unknown, and returns progress and any round to resume (FR-022) |
| `POST /v1/me/announced` | `{"deviceId","badges":["film-critic"]}` | `{}` | Sets `announced = 1` after the browser shows them |
| `POST /v1/rounds` | `{"deviceId","mode":"classic"\|"survival","lang":"en"\|"es"}` | `QuestionView` | Abandons any active round. `429 {"error":"too-many-rounds"}` past `limits.roundsPerDevicePerDay` |
| `POST /v1/rounds/answer` | `{"deviceId","roundId","idx":n,"choice":0..3}` | `RevealView` | Idempotent: a repeat returns the stored reveal. `409 stale` if `idx` isn't the current question. `404` if the round isn't this device's |
| `POST /v1/rounds/next` | `{"deviceId","roundId","idx":n}` (the idx just revealed) | `{"question":QuestionView}` or `{"results":Results}` | Idempotent: a repeat returns the same question or results |
| `POST /v1/reports` | `{"deviceId","roundId","idx":n}` | `{"status":"recorded"\|"already-reported"}` | Only for a question already answered in this device's round. The server takes the movie and language from it |

From opening the page to the first question, a first-time visitor makes two requests:
`/v1/session`, then `/v1/rounds`. Neither needs a preflight.

## Errors

`{"error": code}` with these codes, each mapped to a locale key in the browser:

| HTTP | Code | Browser behavior |
|---|---|---|
| 401 | `unknown-device` | call `/v1/session` again, return to start |
| 404 | `not-found` | return to start |
| 409 | `stale` | call `/v1/session` and show its `current` |
| 413 | `too-large` | treated as a bug; shown as `net.error` |
| 429 | `too-many-rounds` | show `net.tooMany` |
| 503 | `daily-limit` | show `net.dailyLimit`; no automatic retry |
| network error or 5xx | | retry with backoff, show `net.offline` (research R10) |

## No-leak rule (constitution Principle IV, workflow gate)

The Worker tests assert all of these:

- **Fixed key set**: `QuestionView` has exactly `roundId, idx, total, prompt{title, lang, year,
  genre}, choicesLang, choices[], hud{score, combo, lives}`.
- **Same tag**: `choicesLang` equals the answer language for the round's starting language, on
  every question in both languages. A dedicated test uses a movie whose Spain choice is shown.
- **No answer data before the lock**: no `movieId`, `correct`, `types`, `titles`, `difficulty` or
  `es-ES` value appears in a response sent before that `idx` locks. That covers `/v1/session`'s
  `current.question`, `/v1/rounds` and `/v1/rounds/next`.
- **Bundle**: `dist/` contains no approved Mexican or original title from the real catalog
  (`leak.spec.ts`).

## Test-only behavior

When the Worker variable `TEST_SEED_ENABLED` is `"1"`, `POST /v1/rounds` accepts `"seed": n` for a
repeatable deal. The variable is set only by `wrangler dev --var TEST_SEED_ENABLED:1` in the local
scripts and by the Vitest bindings, never in `wrangler.jsonc`. CI fails if
`wrangler deploy --dry-run` lists it.
