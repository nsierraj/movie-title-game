// Typed helpers over D1 (specs/002-progression-survival/data-model.md). Every write that must land
// together goes through batch(), which D1 runs as one transaction.
import type { Snapshot } from '../src/game/badges.ts'
import type { Choice, Difficulty, RoundMode, StartLanguage, Titles } from '../src/game/types.ts'
import { isDailyLimit } from './limits.ts'

export type Env = { DB: D1Database; TEST_SEED_ENABLED?: string }

/** D1's free plan refuses queries once a daily limit is passed (plan "Risks"; server/limits.ts). */
export class DailyLimit extends Error {}

function wrap(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err)
  if (isDailyLimit(msg)) throw new DailyLimit(msg)
  throw err
}

export type RoundRow = {
  id: string
  device_id: string
  /** `daily` for any row with a daily_date; the column itself then says 'classic'. */
  mode: RoundMode
  start_lang: StartLanguage
  status: 'active' | 'finished' | 'completed' | 'abandoned'
  config_version: number
  lives_left: number | null
  next_idx: number
  score: number
  combo: number
  correct: number
  xp_awarded: number | null
  results_seen: 0 | 1
  started_at: string
  ended_at: string | null
  day: string | null
  /** The challenge's date, or null for Classic and Survival. */
  daily_date: string | null
  /** A RoundFilter, or null for an unfiltered round. */
  filter_json: string | null
}

/** Every round row must load through here (003 research R1). */
export function asRound(row: RoundRow | null): RoundRow | null {
  return row && row.daily_date !== null ? { ...row, mode: 'daily' } : row
}

export type QuestionRow = {
  round_id: string
  idx: number
  movie_id: string
  difficulty: Difficulty
  choices_json: string
  titles_json: string
  shown_at: string | null
  hint_json: string | null
}

export type AnswerRow = {
  round_id: string
  idx: number
  choice: number
  correct: 0 | 1
  picked_types: string
  points: number
  combo_after: number
  answered_at: string
  ms: number | null
}

export type ProgressRow = {
  device_id: string
  xp: number
  best_classic: number | null
  best_survival: number | null
  rounds_finished: number
  spain_rejected: number
  literal_picked: number
  langs_finished: string
  last_day: string | null
}

/** titles_json: the titles as dealt, plus the year and genre the prompt shows. */
export type StoredTitles = Titles & { year: number; genre: string }

/** A dealt question as stored: what's needed to score and reveal it without the catalog. */
export type StoredQuestion = {
  idx: number
  movieId: string
  difficulty: Difficulty
  choices: Choice[]
  titles: StoredTitles
  shownAt: string | null
  /** Positions in `choices` a hint took out; null without one. */
  removed: number[] | null
}

export class Db {
  readonly d1: D1Database
  constructor(d1: D1Database) {
    this.d1 = d1
  }

  prepare(sql: string, ...args: unknown[]): D1PreparedStatement {
    return this.d1.prepare(sql).bind(...args)
  }

  async first<T>(sql: string, ...args: unknown[]): Promise<T | null> {
    try {
      return await this.prepare(sql, ...args).first<T>()
    } catch (err) {
      return wrap(err)
    }
  }

  async all<T>(sql: string, ...args: unknown[]): Promise<T[]> {
    try {
      return (await this.prepare(sql, ...args).all<T>()).results
    } catch (err) {
      return wrap(err)
    }
  }

  async run(sql: string, ...args: unknown[]): Promise<D1Result> {
    try {
      return await this.prepare(sql, ...args).run()
    } catch (err) {
      return wrap(err)
    }
  }

  async batch(statements: D1PreparedStatement[]): Promise<D1Result[]> {
    try {
      return await this.d1.batch(statements)
    } catch (err) {
      return wrap(err)
    }
  }

  device(id: string) {
    return this.first<{ id: string }>('SELECT id FROM device WHERE id = ?', id)
  }

  progress(deviceId: string) {
    return this.first<ProgressRow>('SELECT * FROM progress WHERE device_id = ?', deviceId)
  }

  /** The totals badge rules read. `day` adds that day's Classic rounds. */
  async snapshot(deviceId: string, day?: string): Promise<Snapshot> {
    const [p, movies, played] = await Promise.all([
      this.progress(deviceId),
      this.all<{ movie_id: string }>('SELECT movie_id FROM movie_correct WHERE device_id = ?', deviceId),
      day
        ? this.first<{ rounds: number }>("SELECT rounds FROM play_day WHERE device_id = ? AND day = ? AND mode = 'classic'", deviceId, day)
        : null,
    ])
    return {
      roundsFinished: p?.rounds_finished ?? 0,
      spainRejected: p?.spain_rejected ?? 0,
      literalPicked: p?.literal_picked ?? 0,
      langs: JSON.parse(p?.langs_finished ?? '[]') as StartLanguage[],
      lastDay: p?.last_day ?? null,
      best: { classic: p?.best_classic ?? null, survival: p?.best_survival ?? null },
      moviesCorrect: new Set(movies.map((m) => m.movie_id)),
      classicByDay: day && played ? { [day]: played.rounds } : {},
      dailyStreak: 0, // from the attempts themselves; only the daily code and `me` need it
    }
  }

  async round(id: string) {
    return asRound(await this.first<RoundRow>('SELECT * FROM round WHERE id = ?', id))
  }

  /**
   * The round to resume: the active one with the latest activity. Of the dailies only `today`'s
   * counts; an older one is offered on the start screen instead (003 research R5).
   */
  async activeRound(deviceId: string, today: string) {
    return asRound(
      await this.first<RoundRow>(
        `SELECT * FROM round WHERE device_id = ? AND status = 'active' AND (daily_date IS NULL OR daily_date = ?)
         ORDER BY (SELECT MAX(MAX(COALESCE(q.shown_at, ''), COALESCE(a.answered_at, ''))) FROM round_question q
           LEFT JOIN answer a ON a.round_id = q.round_id AND a.idx = q.idx WHERE q.round_id = round.id) DESC LIMIT 1`,
        deviceId,
        today,
      ),
    )
  }

  /** The Classic or Survival round left unfinished; `round_one_active` allows only one. */
  async savedRound(deviceId: string) {
    return asRound(await this.first<RoundRow>("SELECT * FROM round WHERE device_id = ? AND status = 'active' AND daily_date IS NULL", deviceId))
  }

  async dailyRound(deviceId: string, date: string) {
    return asRound(await this.first<RoundRow>('SELECT * FROM round WHERE device_id = ? AND daily_date = ?', deviceId, date))
  }

  /** Dates of the dailies this device completed. */
  async dailyDates(deviceId: string): Promise<Set<string>> {
    const rows = await this.all<{ daily_date: string }>(
      "SELECT daily_date FROM round WHERE device_id = ? AND daily_date IS NOT NULL AND status = 'finished'",
      deviceId,
    )
    return new Set(rows.map((r) => r.daily_date))
  }

  /** Right or wrong for each answer, in question order. */
  async marks(roundId: string): Promise<boolean[]> {
    const rows = await this.all<{ correct: 0 | 1 }>('SELECT correct FROM answer WHERE round_id = ? ORDER BY idx', roundId)
    return rows.map((r) => r.correct === 1)
  }

  question(roundId: string, idx: number) {
    return this.first<QuestionRow>('SELECT * FROM round_question WHERE round_id = ? AND idx = ?', roundId, idx)
  }

  async hintsUsed(roundId: string): Promise<number> {
    const row = await this.first<{ n: number }>('SELECT COUNT(*) AS n FROM round_question WHERE round_id = ? AND hint_json IS NOT NULL', roundId)
    return row?.n ?? 0
  }

  answer(roundId: string, idx: number) {
    return this.first<AnswerRow>('SELECT * FROM answer WHERE round_id = ? AND idx = ?', roundId, idx)
  }

  /** Movie ID → last time it was shown on this device, across both modes (step 1 FR-003). */
  async lastShown(deviceId: string): Promise<Record<string, string>> {
    const rows = await this.all<{ movie_id: string; at: string }>(
      `SELECT q.movie_id, MAX(q.shown_at) AS at FROM round_question q JOIN round r ON r.id = q.round_id
       WHERE r.device_id = ? AND q.shown_at IS NOT NULL GROUP BY q.movie_id`,
      deviceId,
    )
    return Object.fromEntries(rows.map((r) => [r.movie_id, r.at]))
  }

  /** Start times of this device's Classic and Survival rounds since `sinceIso`, for limits.roundsPerDevicePerDay. */
  async roundStartsSince(deviceId: string, sinceIso: string): Promise<string[]> {
    const rows = await this.all<{ started_at: string }>(
      'SELECT started_at FROM round WHERE device_id = ? AND started_at >= ? AND daily_date IS NULL',
      deviceId,
      sinceIso,
    )
    return rows.map((r) => r.started_at)
  }
}

export function parseQuestion(row: QuestionRow): StoredQuestion {
  return {
    idx: row.idx,
    movieId: row.movie_id,
    difficulty: row.difficulty,
    choices: JSON.parse(row.choices_json) as Choice[],
    titles: JSON.parse(row.titles_json) as StoredTitles,
    shownAt: row.shown_at,
    removed: row.hint_json === null ? null : (JSON.parse(row.hint_json) as number[]),
  }
}
