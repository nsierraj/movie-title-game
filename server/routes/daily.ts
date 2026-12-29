// The daily challenge: one per US Eastern date, one attempt per device
// (specs/003-daily-challenge/contracts/api.md, research R1 to R5).
import { currentStreak, dailyOpen, pickDaily, previousDate } from '../../src/game/daily.ts'
import { buildQuestion, orderPool, type LastShown } from '../../src/game/deal.ts'
import { createRng, type Rng } from '../../src/game/random.ts'
import type { PlayableMovie, StartLanguage } from '../../src/game/types.ts'
import { ApiError, type Ctx } from '../context.ts'
import { easternDay, nextMidnight } from '../day.ts'
import type { StoredQuestion } from '../db.ts'
import { int, resultsOf, resume, toStored, type Current } from './rounds.ts'

export type DailyStatus = {
  /** Today, US Eastern. */
  date: string
  status: 'available' | 'in-progress' | 'completed'
  /** The language today's attempt was started in. */
  lang: StartLanguage | null
  /** UTC time of the next daily. */
  nextAt: string
  result: { score: number; correct: number; marks: boolean[] } | null
  /** Yesterday's date, while that attempt can still be finished. */
  unfinished: string | null
  streak: { days: number; doneToday: boolean }
}

type Challenge = { en: StoredQuestion[]; es: StoredQuestion[] }

/** What the start screen's card shows. Nothing here says anything about the movies. */
export async function dailyStatus(ctx: Ctx, deviceId: string): Promise<DailyStatus> {
  const now = ctx.now()
  const date = easternDay(now, ctx.config.dayTimeZone)
  const [today, yesterday, dates] = await Promise.all([
    ctx.db.dailyRound(deviceId, date),
    ctx.db.dailyRound(deviceId, previousDate(date)),
    ctx.db.dailyDates(deviceId),
  ])
  const done = today?.status === 'finished'
  return {
    date,
    status: done ? 'completed' : today ? 'in-progress' : 'available',
    lang: today?.start_lang ?? null,
    nextAt: nextMidnight(now, ctx.config.dayTimeZone),
    result: done ? { score: today.score, correct: today.correct, marks: await ctx.db.marks(today.id) } : null,
    unfinished: yesterday?.status === 'active' ? yesterday.daily_date : null,
    streak: currentStreak(dates, date),
  }
}

/** POST /v1/daily: start today's attempt, or go on with one that is still open. Safe to repeat. */
export async function startDaily(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<Current> {
  const { date, lang } = body
  if (lang !== 'en' && lang !== 'es') throw new ApiError(400, 'bad-request')
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ApiError(400, 'bad-request')
  const today = easternDay(ctx.now(), ctx.config.dayTimeZone)

  let round = await ctx.db.dailyRound(deviceId, date)
  if (!round) {
    // A page left open past midnight still offers yesterday's date.
    if (date !== today) throw new ApiError(409, 'stale')
    const seed = ctx.env.TEST_SEED_ENABLED === '1' ? int(body.seed) : null
    const challenge = await challengeFor(ctx, date, seed === null ? createRng() : createRng(seed))
    await createAttempt(ctx, deviceId, date, lang, challenge[lang])
    round = (await ctx.db.dailyRound(deviceId, date))!
  }
  if (round.status === 'finished') return { results: await resultsOf(ctx, round) }
  if (round.status !== 'active' || !dailyOpen(date, today)) throw new ApiError(409, 'stale')
  return resume(ctx, round)
}

/**
 * The attempt and its 5 questions, and the end of any older one left unfinished. If two requests
 * race, the unique index keeps one round and the other request's questions find no round to join.
 */
async function createAttempt(ctx: Ctx, deviceId: string, date: string, lang: StartLanguage, questions: StoredQuestion[]): Promise<void> {
  const { db } = ctx
  const now = ctx.now()
  const id = crypto.randomUUID()
  await db.batch([
    db.prepare(
      "UPDATE round SET status = 'abandoned', ended_at = ? WHERE device_id = ? AND status = 'active' AND daily_date < ?",
      now,
      deviceId,
      date,
    ),
    db.prepare(
      `INSERT INTO round (id, device_id, mode, start_lang, status, config_version, next_idx, started_at, daily_date)
       VALUES (?, ?, 'classic', ?, 'active', ?, 0, ?, ?) ON CONFLICT DO NOTHING`,
      id,
      deviceId,
      lang,
      ctx.config.version,
      now,
      date,
    ),
    db.prepare('UPDATE device SET last_seen_at = ? WHERE id = ?', now, deviceId),
    ...questions.map((q) =>
      db.prepare(
        `INSERT INTO round_question (round_id, idx, movie_id, difficulty, choices_json, titles_json, shown_at)
         SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM round WHERE id = ?)`,
        id,
        q.idx,
        q.movieId,
        q.difficulty,
        JSON.stringify(q.choices),
        JSON.stringify(q.titles),
        q.idx === 0 ? now : null,
        id,
      ),
    ),
  ])
}

type ChallengeRow = { en_json: string; es_json: string }

const challengeRow = (ctx: Ctx, date: string) =>
  ctx.db.first<ChallengeRow>('SELECT en_json, es_json FROM daily_challenge WHERE date = ?', date)

/**
 * The date's questions, chosen at random by the first player to start and stored, so everyone gets
 * the same ones and nobody can work them out from the public code (research R2).
 */
async function challengeFor(ctx: Ctx, date: string, rng: Rng): Promise<Challenge> {
  let row = await challengeRow(ctx, date)
  if (!row) {
    const made = questionsFor(ctx, pickDaily(ctx.catalog, ctx.config, await lastUsed(ctx, date), rng), rng)
    await ctx.db.batch([
      ctx.db.prepare(
        `INSERT INTO daily_challenge (date, en_json, es_json, config_version, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
        date,
        JSON.stringify(made.en),
        JSON.stringify(made.es),
        ctx.config.version,
        ctx.now(),
      ),
      ...recordMovies(ctx, date),
    ])
    row = (await challengeRow(ctx, date))! // another request's, if it got there first
  }
  const stored = parseChallenge(row)
  const approved = new Set(ctx.catalog.map((m) => m.id))
  if (stored.en.every((q) => approved.has(q.movieId))) return stored
  return replaceRemoved(ctx, date, row, approved, rng)
}

/** Swap movies that lost their approval today for others of the same difficulty (research R3). */
async function replaceRemoved(ctx: Ctx, date: string, row: ChallengeRow, approved: Set<string>, rng: Rng): Promise<Challenge> {
  const next = parseChallenge(row)
  const pool = orderPool(ctx.catalog, await lastUsed(ctx, date), rng)
  const used = new Set(next.en.map((q) => q.movieId))
  next.en.forEach((q, idx) => {
    if (approved.has(q.movieId)) return
    const movie = pool.find((m) => m.difficulty === q.difficulty && !used.has(m.id))
    if (!movie) throw new Error(`no ${q.difficulty} movie left to replace ${q.movieId}`)
    used.add(movie.id)
    const made = questionsFor(ctx, [movie], rng)
    next.en[idx] = { ...made.en[0], idx }
    next.es[idx] = { ...made.es[0], idx }
  })
  await ctx.db.batch([
    ctx.db.prepare(
      'UPDATE daily_challenge SET en_json = ?, es_json = ? WHERE date = ? AND en_json = ?',
      JSON.stringify(next.en),
      JSON.stringify(next.es),
      date,
      row.en_json,
    ),
    ...recordMovies(ctx, date),
  ])
  return parseChallenge((await challengeRow(ctx, date))!)
}

/** daily_movie follows whatever the stored challenge says, so a lost race can't record the wrong movies. */
function recordMovies(ctx: Ctx, date: string): D1PreparedStatement[] {
  return [
    ctx.db.prepare('DELETE FROM daily_movie WHERE date = ?', date),
    ctx.db.prepare(
      `INSERT INTO daily_movie (date, idx, movie_id)
       SELECT c.date, q.key, json_extract(q.value, '$.movieId') FROM daily_challenge c, json_each(c.en_json) q WHERE c.date = ?`,
      date,
    ),
  ]
}

/** Movie ID → the last date before `date` that a daily used it. */
async function lastUsed(ctx: Ctx, date: string): Promise<LastShown> {
  const rows = await ctx.db.all<{ movie_id: string; at: string }>(
    'SELECT movie_id, MAX(date) AS at FROM daily_movie WHERE date < ? GROUP BY movie_id',
    date,
  )
  return Object.fromEntries(rows.map((r) => [r.movie_id, r.at]))
}

function questionsFor(ctx: Ctx, movies: readonly PlayableMovie[], rng: Rng): Challenge {
  const build = (lang: StartLanguage) => movies.map((m, idx) => toStored(buildQuestion(m, lang, ctx.config, rng), idx, null))
  return { en: build('en'), es: build('es') }
}

function parseChallenge(row: ChallengeRow): Challenge {
  return { en: JSON.parse(row.en_json) as StoredQuestion[], es: JSON.parse(row.es_json) as StoredQuestion[] }
}
