// Rounds: start, answer, next (contracts/api.md; data-model.md "State changes").
import { nextCombo, pointsFor } from '../../src/game/scoring.ts'
import { xpFor } from '../../src/game/progress.ts'
import { dealRound } from '../../src/game/deal.ts'
import { createRng } from '../../src/game/random.ts'
import type { Choice } from '../../src/game/types.ts'
import { ApiError, type Ctx } from '../context.ts'
import { parseQuestion, type AnswerRow, type RoundRow, type StoredQuestion, type StoredTitles } from '../db.ts'
import { easternDay } from '../day.ts'
import { toQuestionView, toResults, toRevealView, totalFor, type Hud, type QuestionView, type Results, type RevealView } from '../views.ts'

export type Current = { question: QuestionView } | { reveal: RevealView } | { results: Results } | Record<string, never>

const HOURS_26 = 26 * 3_600_000

function int(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) ? v : null
}

async function ownRound(ctx: Ctx, deviceId: string, roundId: unknown): Promise<RoundRow> {
  const round = typeof roundId === 'string' ? await ctx.db.round(roundId) : null
  if (!round || round.device_id !== deviceId) throw new ApiError(404, 'not-found')
  return round
}

async function storedQuestion(ctx: Ctx, roundId: string, idx: number): Promise<StoredQuestion | null> {
  const row = await ctx.db.question(roundId, idx)
  return row ? parseQuestion(row) : null
}

/** The HUD as it stood right after answer `idx`, rebuilt from the stored answers. */
async function hudAfter(ctx: Ctx, round: RoundRow, idx: number): Promise<Hud> {
  const rows = await ctx.db.all<{ points: number; correct: number; combo_after: number }>(
    'SELECT points, correct, combo_after FROM answer WHERE round_id = ? AND idx <= ? ORDER BY idx',
    round.id,
    idx,
  )
  const misses = rows.filter((r) => r.correct === 0).length
  return {
    score: rows.reduce((sum, r) => sum + r.points, 0),
    combo: rows.at(-1)?.combo_after ?? 0,
    lives: round.mode === 'survival' ? Math.max(0, ctx.config.survival.lives - misses) : null,
  }
}

function isLastClassic(ctx: Ctx, round: RoundRow, idx: number): boolean {
  return round.mode === 'classic' && idx === (totalFor(round, ctx.config) ?? 0) - 1
}

async function reveal(ctx: Ctx, round: RoundRow, q: StoredQuestion, a: AnswerRow): Promise<RevealView> {
  const hud = await hudAfter(ctx, round, q.idx)
  return toRevealView(q, a, round, hud, isLastClassic(ctx, round, q.idx), ctx.config)
}

export async function startRound(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<QuestionView> {
  const { mode, lang } = body
  if (mode !== 'classic') throw new ApiError(400, 'bad-request') // Survival arrives with US2
  if (lang !== 'en' && lang !== 'es') throw new ApiError(400, 'bad-request')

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
  const dealt = dealRound(ctx.catalog, ctx.config, lastShown, lang, rng)

  const id = crypto.randomUUID()
  const db = ctx.db
  const statements = [
    db.prepare("UPDATE round SET status = 'abandoned', ended_at = ? WHERE device_id = ? AND status = 'active'", now, deviceId),
    db.prepare(
      `INSERT INTO round (id, device_id, mode, start_lang, status, config_version, lives_left, next_idx, started_at)
       VALUES (?, ?, 'classic', ?, 'active', ?, NULL, 0, ?)`,
      id,
      deviceId,
      lang,
      ctx.config.version,
      now,
    ),
    db.prepare('UPDATE device SET last_seen_at = ? WHERE id = ?', now, deviceId),
  ]
  const stored: StoredQuestion[] = dealt.map((q, idx) => {
    const titles: StoredTitles = { ...q.movie.titles, year: q.movie.year, genre: q.movie.genre }
    return { idx, movieId: q.movieId, difficulty: q.movie.difficulty, choices: q.choices, titles, shownAt: idx === 0 ? now : null }
  })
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
  return toQuestionView(stored[0], round, ctx.config)
}

export async function answerQuestion(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<RevealView> {
  const round = await ownRound(ctx, deviceId, body.roundId)
  const idx = int(body.idx)
  const choice = int(body.choice)
  if (idx === null || choice === null || choice < 0 || choice > 3) throw new ApiError(400, 'bad-request')

  const q = await storedQuestion(ctx, round.id, idx)
  if (!q) throw new ApiError(409, 'stale')
  const existing = await ctx.db.answer(round.id, idx)
  if (existing) return reveal(ctx, round, q, existing) // the first answer wins (research R6)
  if (round.status !== 'active' || round.next_idx !== idx || q.shownAt === null) throw new ApiError(409, 'stale')

  const now = ctx.now()
  const picked: Choice = q.choices[choice]
  const comboAfter = nextCombo(round.combo, picked.correct)
  const points = pointsFor(q.difficulty, comboAfter, ctx.config)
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
      `UPDATE round SET score = score + ?, combo = ?, correct = correct + ? WHERE id = ? AND changes() = 1`,
      points,
      comboAfter,
      picked.correct ? 1 : 0,
      round.id,
    ),
  ])
  const a = (await ctx.db.answer(round.id, idx))!
  return reveal(ctx, round, q, a)
}

/** Previous best in this mode: the highest score among the device's earlier ended rounds. */
async function previousBest(ctx: Ctx, round: RoundRow): Promise<number | null> {
  const row = await ctx.db.first<{ best: number | null }>(
    `SELECT MAX(score) AS best FROM round WHERE device_id = ? AND mode = ? AND status IN ('finished', 'completed')
     AND id != ? AND ended_at <= ?`,
    round.device_id,
    round.mode,
    round.id,
    round.ended_at,
  )
  return row?.best ?? null
}

async function resultsOf(ctx: Ctx, round: RoundRow): Promise<Results> {
  const answered = await ctx.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM answer WHERE round_id = ?', round.id)
  const progress = await ctx.db.progress(round.device_id)
  return toResults(round, answered?.n ?? 0, progress?.xp ?? 0, await previousBest(ctx, round), [], ctx.config)
}

/** End a round in one batch: the round row, Progress, MovieCorrect and PlayDay. */
async function endRound(ctx: Ctx, round: RoundRow, status: 'finished' | 'completed'): Promise<Results> {
  const now = ctx.now()
  const day = easternDay(now, ctx.config.dayTimeZone)
  const xp = xpFor(round.score, ctx.config)
  const before = await ctx.db.progress(round.device_id)
  const rows = await ctx.db.all<{ choices_json: string; movie_id: string; choice: number; correct: number }>(
    `SELECT q.choices_json, q.movie_id, a.choice, a.correct FROM answer a
     JOIN round_question q ON q.round_id = a.round_id AND q.idx = a.idx WHERE a.round_id = ?`,
    round.id,
  )
  let spainRejected = 0
  let literalPicked = 0
  for (const r of rows) {
    const choices = JSON.parse(r.choices_json) as Choice[]
    const pickedTypes = choices[r.choice].types
    if (choices.some((c) => c.types.includes('spain')) && !pickedTypes.includes('spain')) spainRejected++
    if (pickedTypes.includes('literal')) literalPicked++
  }
  const langs = new Set<string>(JSON.parse(before?.langs_finished ?? '[]') as string[])
  langs.add(round.start_lang)
  const bestColumn = round.mode === 'classic' ? 'best_classic' : 'best_survival'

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
         ${bestColumn} = CASE WHEN ${bestColumn} IS NULL OR ? > ${bestColumn} THEN ? ELSE ${bestColumn} END,
         rounds_finished = rounds_finished + 1, spain_rejected = spain_rejected + ?,
         literal_picked = literal_picked + ?, langs_finished = ?, last_day = ?
       WHERE device_id = ? AND changes() = 1`,
      xp,
      round.score,
      round.score,
      spainRejected,
      literalPicked,
      JSON.stringify([...langs].sort()),
      day,
      round.device_id,
    ),
    // Also guarded: runs only if the Progress update above changed its row.
    db.prepare(
      `INSERT INTO play_day (device_id, day, mode, rounds) SELECT ?, ?, ?, 1 WHERE changes() = 1
       ON CONFLICT (device_id, day, mode) DO UPDATE SET rounds = rounds + 1`,
      round.device_id,
      day,
      round.mode,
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
    if (isLastClassic(ctx, round, idx)) return { results: await resultsOf(ctx, round) }
    throw new ApiError(409, 'stale')
  }
  if (round.status !== 'active') throw new ApiError(409, 'stale')

  // A repeat after the round already moved on returns the same next question.
  if (round.next_idx === idx + 1) {
    const q = (await storedQuestion(ctx, round.id, idx + 1))!
    return { question: toQuestionView(q, round, ctx.config) }
  }
  if (round.next_idx !== idx || !(await ctx.db.answer(round.id, idx))) throw new ApiError(409, 'stale')

  if (isLastClassic(ctx, round, idx)) return { results: await endRound(ctx, round, 'finished') }

  const now = ctx.now()
  await ctx.db.batch([
    ctx.db.prepare('UPDATE round SET next_idx = ? WHERE id = ? AND next_idx = ?', idx + 1, round.id, idx),
    ctx.db.prepare('UPDATE round_question SET shown_at = COALESCE(shown_at, ?) WHERE round_id = ? AND idx = ?', now, round.id, idx + 1),
  ])
  round = (await ctx.db.round(round.id))!
  const q = (await storedQuestion(ctx, round.id, idx + 1))!
  return { question: toQuestionView(q, round, ctx.config) }
}

const RESULTS_RESUME_MS = 10 * 60_000

/**
 * What /v1/session returns to resume (FR-022): the active round's question, or its reveal once
 * answered. With no active round, the results of the device's latest round if it ended in the
 * last 10 minutes and session hasn't returned them before (Round.results_seen).
 */
export async function currentOf(ctx: Ctx, deviceId: string): Promise<Current> {
  const round = await ctx.db.activeRound(deviceId)
  if (!round) {
    const last = await ctx.db.first<RoundRow>(
      'SELECT * FROM round WHERE device_id = ? ORDER BY started_at DESC, rowid DESC LIMIT 1',
      deviceId,
    )
    const recent = last?.ended_at && Date.parse(ctx.now()) - Date.parse(last.ended_at) <= RESULTS_RESUME_MS
    if (!last || !recent || last.results_seen === 1 || (last.status !== 'finished' && last.status !== 'completed')) return {}
    await ctx.db.run('UPDATE round SET results_seen = 1 WHERE id = ?', last.id)
    return { results: await resultsOf(ctx, last) }
  }
  const q = await storedQuestion(ctx, round.id, round.next_idx)
  if (!q) return {}
  const a = await ctx.db.answer(round.id, round.next_idx)
  if (a) return { reveal: await reveal(ctx, round, q, a) }
  return { question: toQuestionView(q, round, ctx.config) }
}
