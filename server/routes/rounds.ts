// Rounds: start, answer, next (contracts/api.md; data-model.md "State changes").
import { addRound, badgesEarned, type FinishedRound } from '../../src/game/badges.ts'
import { nextCombo, pointsFor } from '../../src/game/scoring.ts'
import { xpFor } from '../../src/game/progress.ts'
import { dailyOpen, streakEnding } from '../../src/game/daily.ts'
import { buildQuestion, dealRound } from '../../src/game/deal.ts'
import { createRng, pick } from '../../src/game/random.ts'
import { nextMovie } from '../../src/game/survival.ts'
import { matches, parseChoice, toRoundFilter, type RoundFilter } from '../../src/game/filter.ts'
import type { Choice, PlayableMovie, Question } from '../../src/game/types.ts'
import { ApiError, type Ctx } from '../context.ts'
import { asRound, parseQuestion, type AnswerRow, type RoundRow, type StoredQuestion, type StoredTitles } from '../db.ts'
import { easternDay } from '../day.ts'
import { toQuestionView, toResults, toRevealView, totalFor, type DailyResult, type Hud, type QuestionView, type Results, type RevealView } from '../views.ts'
import { boardResult } from './board.ts'
import { missedIn } from './missed.ts'

export type Current = { question: QuestionView } | { reveal: RevealView } | { results: Results } | Record<string, never>

const HOURS_26 = 26 * 3_600_000

export function int(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) ? v : null
}

export async function ownRound(ctx: Ctx, deviceId: string, roundId: unknown): Promise<RoundRow> {
  const round = typeof roundId === 'string' ? await ctx.db.round(roundId) : null
  if (!round || round.device_id !== deviceId) throw new ApiError(404, 'not-found')
  return round
}

async function storedQuestion(ctx: Ctx, roundId: string, idx: number): Promise<StoredQuestion | null> {
  const row = await ctx.db.question(roundId, idx)
  return row ? parseQuestion(row) : null
}

async function questionView(ctx: Ctx, q: StoredQuestion, round: RoundRow): Promise<QuestionView> {
  return toQuestionView(q, round, await ctx.db.hintsUsed(round.id), ctx.config)
}

/** A dealt question in the form round_question stores. */
export function toStored(q: Question, idx: number, shownAt: string | null): StoredQuestion {
  const titles: StoredTitles = { ...q.movie.titles, year: q.movie.year, genre: q.movie.genre }
  return { idx, movieId: q.movieId, difficulty: q.movie.difficulty, choices: q.choices, titles, shownAt, removed: null }
}

/** The movies a round may use: all of them, or those its filter matches. */
function poolOf(ctx: Ctx, round: Pick<RoundRow, 'filter_json'>): PlayableMovie[] {
  if (round.filter_json === null) return ctx.catalog
  const filter = JSON.parse(round.filter_json) as RoundFilter
  return ctx.catalog.filter((m) => matches(m, filter))
}

/** The filter to store for a new round, or null if the choice leaves nothing out (005 research R3). */
function filterFor(ctx: Ctx, raw: unknown): string | null {
  if (raw === undefined || raw === null) return null
  const choice = parseChoice(raw, ctx.config)
  if (!choice) throw new ApiError(400, 'bad-request')
  const filter_json = JSON.stringify(toRoundFilter(choice, ctx.config))
  const size = poolOf(ctx, { filter_json }).length
  if (size === ctx.catalog.length) return null
  if (size < ctx.config.filters.minMovies) throw new ApiError(400, 'too-few-movies')
  return filter_json
}

/** The movies dealt in this round up to question `idx`. */
async function dealtMovies(ctx: Ctx, roundId: string, idx: number): Promise<Set<string>> {
  const rows = await ctx.db.all<{ movie_id: string }>(
    'SELECT movie_id FROM round_question WHERE round_id = ? AND idx <= ?',
    roundId,
    idx,
  )
  return new Set(rows.map((r) => r.movie_id))
}

/**
 * The HUD as it stood right after answer `idx`, rebuilt from the stored answers. Lives count back
 * from the run's own lives_left, so a config change mid-run can't make the two disagree.
 */
async function hudAfter(ctx: Ctx, round: RoundRow, idx: number): Promise<Hud> {
  const rows = await ctx.db.all<{ idx: number; points: number; correct: number; combo_after: number; lives_left: number | null }>(
    `SELECT a.idx, a.points, a.correct, a.combo_after, r.lives_left FROM answer a JOIN round r ON r.id = a.round_id
     WHERE a.round_id = ? ORDER BY a.idx`,
    round.id,
  )
  const upTo = rows.filter((r) => r.idx <= idx)
  const livesNow = rows[0]?.lives_left ?? null
  const missesSince = rows.filter((r) => r.idx > idx && r.correct === 0).length
  return {
    score: upTo.reduce((sum, r) => sum + r.points, 0),
    combo: upTo.at(-1)?.combo_after ?? 0,
    lives: livesNow === null ? null : livesNow + missesSince,
  }
}

/**
 * How the round ends once question `idx` is answered, or null if it goes on. Classic and the daily
 * end after their last question; Survival when no life is left, or as completed when every movie it may use has been dealt.
 */
async function endingAt(ctx: Ctx, round: RoundRow, idx: number, lives: number | null): Promise<'finished' | 'completed' | null> {
  if (round.mode !== 'survival') return idx === (totalFor(round, ctx.config) ?? 0) - 1 ? 'finished' : null
  if (lives === 0) return 'finished'
  const used = await dealtMovies(ctx, round.id, idx)
  return poolOf(ctx, round).every((m) => used.has(m.id)) ? 'completed' : null
}

/** A daily can't be played once the day after its date is over (003 research R5). */
function isClosed(ctx: Ctx, round: RoundRow): boolean {
  return round.daily_date !== null && !dailyOpen(round.daily_date, easternDay(ctx.now(), ctx.config.dayTimeZone))
}

/** The daily ends when its last answer locks, so closing the page can't cost the streak (R4). */
async function endDailyIfDone(ctx: Ctx, roundId: string, idx: number): Promise<void> {
  const round = await ctx.db.round(roundId)
  if (round?.mode !== 'daily' || round.status !== 'active' || isClosed(ctx, round)) return
  if (await endingAt(ctx, round, idx, null)) await endRound(ctx, round, 'finished')
}

async function reveal(ctx: Ctx, round: RoundRow, q: StoredQuestion, a: AnswerRow): Promise<RevealView> {
  const hud = await hudAfter(ctx, round, q.idx)
  const ending = await endingAt(ctx, round, q.idx, hud.lives)
  return toRevealView(q, a, round, hud, ending !== null, ctx.config)
}

export async function startRound(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<QuestionView> {
  const { mode, lang } = body
  if (mode !== 'classic' && mode !== 'survival') throw new ApiError(400, 'bad-request')
  if (lang !== 'en' && lang !== 'es') throw new ApiError(400, 'bad-request')
  const filterJson = filterFor(ctx, body.filter)
  const pool = poolOf(ctx, { filter_json: filterJson })

  const now = ctx.now()
  const today = easternDay(now, ctx.config.dayTimeZone)
  const since = new Date(Date.parse(now) - HOURS_26).toISOString()
  const startsToday = (await ctx.db.roundStartsSince(deviceId, since)).filter(
    (t) => easternDay(t, ctx.config.dayTimeZone) === today,
  ).length
  if (startsToday >= ctx.config.limits.roundsPerDevicePerDay) throw new ApiError(429, 'too-many-rounds')

  const seed = ctx.env.TEST_SEED_ENABLED === '1' ? int(body.seed) : null
  const rng = seed === null ? createRng() : createRng(seed)
  const lastShown = await ctx.db.lastShown(deviceId)
  let dealt: Question[]
  if (mode === 'classic') dealt = dealRound(pool, ctx.config, lastShown, lang, rng)
  else {
    // Survival deals one question at a time: the next one depends on how the run goes.
    const movie = nextMovie(pool, new Set(), 0, ctx.config, lastShown, rng)
    if (!movie) throw new Error('the catalog has no movies')
    dealt = [buildQuestion(movie, lang, ctx.config, rng)]
  }

  const id = crypto.randomUUID()
  const db = ctx.db
  const statements = [
    db.prepare("UPDATE round SET status = 'abandoned', ended_at = ? WHERE device_id = ? AND status = 'active' AND daily_date IS NULL", now, deviceId),
    db.prepare(
      `INSERT INTO round (id, device_id, mode, start_lang, status, config_version, lives_left, next_idx, started_at, filter_json)
       VALUES (?, ?, ?, ?, 'active', ?, ?, 0, ?, ?)`,
      id,
      deviceId,
      mode,
      lang,
      ctx.config.version,
      mode === 'survival' ? ctx.config.survival.lives : null,
      now,
      filterJson,
    ),
    db.prepare('UPDATE device SET last_seen_at = ? WHERE id = ?', now, deviceId),
  ]
  const stored = dealt.map((q, idx) => toStored(q, idx, idx === 0 ? now : null))
  for (const q of stored) {
    statements.push(
      db.prepare(
        `INSERT INTO round_question (round_id, idx, movie_id, difficulty, choices_json, titles_json, shown_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        id,
        q.idx,
        q.movieId,
        q.difficulty,
        JSON.stringify(q.choices),
        JSON.stringify(q.titles),
        q.shownAt,
      ),
    )
  }
  await db.batch(statements)
  const round = (await db.round(id))!
  return toQuestionView(stored[0], round, 0, ctx.config)
}

export async function answerQuestion(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<RevealView> {
  const round = await ownRound(ctx, deviceId, body.roundId)
  const idx = int(body.idx)
  const choice = int(body.choice)
  if (idx === null || choice === null || choice < 0 || choice > 3) throw new ApiError(400, 'bad-request')

  const q = await storedQuestion(ctx, round.id, idx)
  if (!q) throw new ApiError(409, 'stale')
  const existing = await ctx.db.answer(round.id, idx)
  if (existing) {
    // A repeat finishes the job if the request that saved the last answer died before ending the daily.
    if (round.mode === 'daily') await endDailyIfDone(ctx, round.id, idx)
    return reveal(ctx, round, q, existing) // the first answer wins (research R6)
  }
  if (isClosed(ctx, round)) throw new ApiError(409, 'stale')
  if (round.status !== 'active' || round.next_idx !== idx || q.shownAt === null) throw new ApiError(409, 'stale')

  if (q.removed?.includes(choice)) throw new ApiError(400, 'bad-request')

  const now = ctx.now()
  const picked: Choice = q.choices[choice]
  const comboAfter = nextCombo(round.combo, picked.correct)
  const points = pointsFor(q.difficulty, comboAfter, ctx.config, q.removed ? ctx.config.hints.pointsFactor : 1)
  const ms = Math.max(0, Date.parse(now) - Date.parse(q.shownAt))

  // One transaction. The round update runs only if this request's answer row went in.
  await ctx.db.batch([
    ctx.db.prepare(
      `INSERT INTO answer (round_id, idx, choice, correct, picked_types, points, combo_after, answered_at, ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      round.id,
      idx,
      choice,
      picked.correct ? 1 : 0,
      JSON.stringify(picked.correct ? [] : picked.types),
      points,
      comboAfter,
      now,
      ms,
    ),
    ctx.db.prepare(
      // lives_left stays NULL in Classic: NULL minus anything is NULL.
      `UPDATE round SET score = score + ?, combo = ?, correct = correct + ?, lives_left = lives_left - ?
       WHERE id = ? AND changes() = 1`,
      points,
      comboAfter,
      picked.correct ? 1 : 0,
      picked.correct ? 0 : 1,
      round.id,
    ),
  ])
  const a = (await ctx.db.answer(round.id, idx))!
  if (round.mode === 'daily') await endDailyIfDone(ctx, round.id, idx)
  return reveal(ctx, round, q, a)
}

/**
 * POST /v1/rounds/hint (specs/011-hints/contracts/api.md): take wrong titles out of the current question.
 * The update writes once per question and only while the round has hints, so a repeat reads the same ones.
 */
export async function useHint(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<QuestionView> {
  const round = await ownRound(ctx, deviceId, body.roundId)
  const idx = int(body.idx)
  if (idx === null || round.mode === 'daily') throw new ApiError(400, 'bad-request')
  if (round.status !== 'active' || round.next_idx !== idx) throw new ApiError(409, 'stale')
  const q = await storedQuestion(ctx, round.id, idx)
  if (!q || (await ctx.db.answer(round.id, idx))) throw new ApiError(409, 'stale')
  if (q.removed) return questionView(ctx, q, round)

  const wrong = q.choices.flatMap((c, i) => (c.correct ? [] : [i]))
  const removed = pick(wrong, ctx.config.hints.remove, createRng()).sort((a, b) => a - b)
  await ctx.db.run(
    `UPDATE round_question SET hint_json = ? WHERE round_id = ? AND idx = ? AND hint_json IS NULL
       AND (SELECT COUNT(*) FROM round_question h WHERE h.round_id = ? AND h.hint_json IS NOT NULL) < ?
       AND EXISTS (SELECT 1 FROM round WHERE id = ? AND status = 'active' AND next_idx = ?)
       AND NOT EXISTS (SELECT 1 FROM answer WHERE round_id = ? AND idx = ?)`,
    JSON.stringify(removed),
    round.id,
    idx,
    round.id,
    ctx.config.hints.perRound,
    round.id,
    idx,
    round.id,
    idx,
  )
  const after = (await storedQuestion(ctx, round.id, idx))!
  if (!after.removed) throw new ApiError(409, 'stale')
  return questionView(ctx, after, round)
}

/** Previous best in this mode: the highest score among the device's earlier ended rounds. */
async function previousBest(ctx: Ctx, round: RoundRow): Promise<number | null> {
  const row = await ctx.db.first<{ best: number | null }>(
    `SELECT MAX(score) AS best FROM round WHERE device_id = ? AND mode = ? AND status IN ('finished', 'completed')
     AND daily_date IS NULL AND filter_json IS NULL AND id != ? AND ended_at <= ?`,
    round.device_id,
    round.mode,
    round.id,
    round.ended_at,
  )
  return row?.best ?? null
}

/** The date, marks and streak a daily's results show; null for the other modes. */
async function dailyResult(ctx: Ctx, round: RoundRow): Promise<DailyResult | null> {
  if (round.daily_date === null) return null
  const [marks, dates] = await Promise.all([ctx.db.marks(round.id), ctx.db.dailyDates(round.device_id)])
  return { date: round.daily_date, marks, streak: streakEnding(dates, round.daily_date) }
}

export async function resultsOf(ctx: Ctx, round: RoundRow): Promise<Results> {
  const answered = await ctx.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM answer WHERE round_id = ?', round.id)
  const progress = await ctx.db.progress(round.device_id)
  const awards = await ctx.db.all<{ badge_id: string }>('SELECT badge_id FROM badge_award WHERE round_id = ?', round.id)
  const awarded = new Set(awards.map((a) => a.badge_id))
  const newBadges = ctx.config.badges.map((b) => b.id).filter((id) => awarded.has(id))
  const daily = await dailyResult(ctx, round)
  const best = daily || round.filter_json !== null ? null : await previousBest(ctx, round)
  return toResults(round, answered?.n ?? 0, progress?.xp ?? 0, best, newBadges, daily, await boardResult(ctx, round), await missedIn(ctx, round.id), ctx.config)
}

/** End a round in one batch: the round row, Progress, PlayDay, BadgeAward and MovieCorrect. */
async function endRound(ctx: Ctx, round: RoundRow, status: 'finished' | 'completed'): Promise<Results> {
  const now = ctx.now()
  const day = easternDay(now, ctx.config.dayTimeZone)
  const daily = round.daily_date
  const xp = xpFor(round.score, ctx.config) + (daily === null ? 0 : ctx.config.xp.dailyBonus)
  const before = await ctx.db.snapshot(round.device_id, day)
  const rows = await ctx.db.all<{ choices_json: string; movie_id: string; choice: number; correct: number; hint_json: string | null }>(
    `SELECT q.choices_json, q.hint_json, q.movie_id, a.choice, a.correct FROM answer a
     JOIN round_question q ON q.round_id = a.round_id AND q.idx = a.idx WHERE a.round_id = ? ORDER BY a.idx`,
    round.id,
  )
  const played: FinishedRound = {
    mode: round.mode,
    lang: round.start_lang,
    score: round.score,
    filtered: round.filter_json !== null,
    day,
    // From the run itself, so a config change mid-run can't shift which life was the last.
    livesAtStart: round.lives_left === null ? null : round.lives_left + rows.filter((r) => r.correct === 0).length,
    answers: rows.map((r) => ({
      movieId: r.movie_id,
      choices: JSON.parse(r.choices_json) as Choice[],
      choice: r.choice,
      ...(r.hint_json !== null && { removed: JSON.parse(r.hint_json) as number[] }),
    })),
    ...(daily !== null && { dailyStreak: streakEnding((await ctx.db.dailyDates(round.device_id)).add(daily), daily) }),
  }
  const after = addRound(before, played)
  // The daily and filtered rounds have no personal best. PlayDay counts every round but the daily.
  const bestColumn = round.filter_json !== null ? null : { classic: 'best_classic', survival: 'best_survival', daily: null }[round.mode]

  const db = ctx.db
  const statements = [
    db.prepare(
      `UPDATE round SET status = ?, xp_awarded = ?, ended_at = ?, day = ? WHERE id = ? AND status = 'active'`,
      status,
      xp,
      now,
      day,
      round.id,
    ),
    // Runs only if the round update above changed a row, so a repeated `next` awards nothing twice.
    db.prepare(
      `UPDATE progress SET xp = xp + ?,
         ${bestColumn === null ? '' : `${bestColumn} = MAX(COALESCE(${bestColumn}, ?), ?),`}
         rounds_finished = rounds_finished + 1, spain_rejected = spain_rejected + ?,
         literal_picked = literal_picked + ?, langs_finished = ?, last_day = ?
       WHERE device_id = ? AND changes() = 1`,
      xp,
      ...(bestColumn === null ? [] : [round.score, round.score]),
      after.spainRejected - before.spainRejected,
      after.literalPicked - before.literalPicked,
      JSON.stringify(after.langs),
      day,
      round.device_id,
    ),
    // Also guarded: runs only if the Progress update above changed its row.
    ...(daily !== null
      ? []
      : [
          db.prepare(
            `INSERT INTO play_day (device_id, day, mode, rounds) SELECT ?, ?, ?, 1 WHERE changes() = 1
             ON CONFLICT (device_id, day, mode) DO UPDATE SET rounds = rounds + 1`,
            round.device_id,
            day,
            round.mode,
          ),
        ]),
    // Guarded the same way by the statement before it. One statement for every badge, because a badge the
    // device already has inserts nothing and would break the chain for the next one. Announced,
    // since the results screen shows them.
    db.prepare(
      `INSERT INTO badge_award (device_id, badge_id, round_id, awarded_at, announced)
       SELECT ?, value, ?, ?, 1 FROM json_each(?) WHERE changes() = 1 ON CONFLICT DO NOTHING`,
      round.device_id,
      round.id,
      now,
      JSON.stringify(badgesEarned(before, played, after, ctx.config)),
    ),
  ]
  for (const r of rows.filter((r) => r.correct === 1)) {
    statements.push(
      db.prepare('INSERT INTO movie_correct (device_id, movie_id) VALUES (?, ?) ON CONFLICT DO NOTHING', round.device_id, r.movie_id),
    )
  }
  // If another request ended the round first, every guarded statement above did nothing,
  // and the results below are the ones that request stored.
  await db.batch(statements)
  return resultsOf(ctx, (await db.round(round.id))!)
}

export async function nextQuestion(
  ctx: Ctx,
  deviceId: string,
  body: Record<string, unknown>,
): Promise<{ question: QuestionView } | { results: Results }> {
  let round = await ownRound(ctx, deviceId, body.roundId)
  const idx = int(body.idx)
  if (idx === null) throw new ApiError(400, 'bad-request')

  if (round.status === 'finished' || round.status === 'completed') {
    if (idx === round.next_idx) return { results: await resultsOf(ctx, round) }
    throw new ApiError(409, 'stale')
  }
  if (round.status !== 'active' || isClosed(ctx, round)) throw new ApiError(409, 'stale')

  // A repeat after the round already moved on returns the same next question.
  if (round.next_idx === idx + 1) {
    const q = (await storedQuestion(ctx, round.id, idx + 1))!
    return { question: await questionView(ctx, q, round) }
  }
  if (round.next_idx !== idx || !(await ctx.db.answer(round.id, idx))) throw new ApiError(409, 'stale')

  const ending = await endingAt(ctx, round, idx, round.lives_left)
  if (ending) return { results: await endRound(ctx, round, ending) }

  const now = ctx.now()
  const deal = round.mode === 'survival' ? [await survivalDeal(ctx, round, idx + 1, now)] : []
  await ctx.db.batch([
    ...deal,
    ctx.db.prepare('UPDATE round SET next_idx = ? WHERE id = ? AND next_idx = ?', idx + 1, round.id, idx),
    ctx.db.prepare('UPDATE round_question SET shown_at = COALESCE(shown_at, ?) WHERE round_id = ? AND idx = ?', now, round.id, idx + 1),
  ])
  round = (await ctx.db.round(round.id))!
  const q = await storedQuestion(ctx, round.id, idx + 1)
  if (!q) throw new ApiError(409, 'stale') // the run was abandoned while this request was dealing
  return { question: await questionView(ctx, q, round) }
}

/**
 * The insert that deals a run's next question. It writes nothing unless the run is still active and
 * on the question before, so of two requests at once only the first deals and both read that one.
 */
async function survivalDeal(ctx: Ctx, round: RoundRow, idx: number, now: string): Promise<D1PreparedStatement> {
  const rng = createRng()
  // Only the questions before this one: if another request already dealt it, that row is the one read.
  const used = await dealtMovies(ctx, round.id, idx - 1)
  const movie = nextMovie(poolOf(ctx, round), used, idx, ctx.config, await ctx.db.lastShown(round.device_id), rng)
  if (!movie) throw new Error('no movie left, but endingAt said the run goes on')
  const q = toStored(buildQuestion(movie, round.start_lang, ctx.config, rng), idx, now)
  return ctx.db.prepare(
    `INSERT INTO round_question (round_id, idx, movie_id, difficulty, choices_json, titles_json, shown_at)
     SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM round WHERE id = ? AND status = 'active' AND next_idx = ?)
     ON CONFLICT DO NOTHING`,
    round.id,
    idx,
    q.movieId,
    q.difficulty,
    JSON.stringify(q.choices),
    JSON.stringify(q.titles),
    now,
    round.id,
    idx - 1,
  )
}

const RESULTS_RESUME_MS = 10 * 60_000

/**
 * What /v1/session returns to resume (FR-022): the active round's question, or its reveal once
 * answered. With no active round, the results of the device's latest round if it ended in the
 * last 10 minutes and session hasn't returned them before (Round.results_seen).
 */
export async function currentOf(ctx: Ctx, deviceId: string): Promise<Current> {
  const round = await ctx.db.activeRound(deviceId, easternDay(ctx.now(), ctx.config.dayTimeZone))
  if (!round) {
    const last = asRound(
      await ctx.db.first<RoundRow>(
        `SELECT * FROM round WHERE device_id = ? AND status IN ('finished', 'completed') ORDER BY ended_at DESC, rowid DESC LIMIT 1`,
        deviceId,
      ),
    )
    const recent = last?.ended_at && Date.parse(ctx.now()) - Date.parse(last.ended_at) <= RESULTS_RESUME_MS
    if (!last || !recent || last.results_seen === 1) return {}
    await ctx.db.run('UPDATE round SET results_seen = 1 WHERE id = ?', last.id)
    return { results: await resultsOf(ctx, last) }
  }
  return resume(ctx, round)
}

/** An active round's current question, or its reveal once answered. */
export async function resume(ctx: Ctx, round: RoundRow): Promise<Current> {
  const q = await storedQuestion(ctx, round.id, round.next_idx)
  if (!q) return {}
  const a = await ctx.db.answer(round.id, round.next_idx)
  if (a) return { reveal: await reveal(ctx, round, q, a) }
  return { question: await questionView(ctx, q, round) }
}

/** POST /v1/rounds/resume: the saved Classic or Survival round, even with a daily open too. `{}` if there is none. */
export async function resumeSaved(ctx: Ctx, deviceId: string): Promise<Current> {
  const round = await ctx.db.savedRound(deviceId)
  return round ? resume(ctx, round) : {}
}
