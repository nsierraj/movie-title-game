// The daily challenge's pure rules (specs/003-daily-challenge/spec.md FR-001, FR-003, FR-015).
import { orderPool, type LastShown } from './deal.ts'
import type { Rng } from './random.ts'
import { DIFFICULTIES, type GameConfig, type PlayableMovie } from './types.ts'

/** The PRD's length for a daily. The mix in config must add up to it. */
export const DAILY_QUESTIONS = 5

export function dailyTotal(config: Pick<GameConfig, 'daily'>): number {
  return DIFFICULTIES.reduce((sum, d) => sum + config.daily.mix[d], 0)
}

/**
 * A date's movies, easy to hard. `lastUsed` maps a movie to the last date a daily used it: never
 * used ones go first, then the ones used longest ago, so none repeats until its difficulty runs out.
 */
export function pickDaily(
  movies: readonly PlayableMovie[],
  config: Pick<GameConfig, 'daily'>,
  lastUsed: LastShown,
  rng: Rng,
): PlayableMovie[] {
  return DIFFICULTIES.flatMap((d) => {
    const pool = orderPool(
      movies.filter((m) => m.difficulty === d),
      lastUsed,
      rng,
    )
    if (pool.length < config.daily.mix[d]) throw new Error(`not enough ${d} movies for a daily`)
    return pool.slice(0, config.daily.mix[d])
  })
}

/** The calendar date before `date` (both `YYYY-MM-DD`). */
export function previousDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
}

/** An attempt can be played on its own date and the next one. */
export function dailyOpen(date: string, today: string): boolean {
  return date === today || date === previousDate(today)
}

/** How many dates in a row, ending on `date`, are in `completed`. */
export function streakEnding(completed: ReadonlySet<string>, date: string): number {
  let days = 0
  for (let d = date; completed.has(d); d = previousDate(d)) days++
  return days
}

/** The streak a device sees today: it holds through today until today's daily is missed. */
export function currentStreak(completed: ReadonlySet<string>, today: string): { days: number; doneToday: boolean } {
  const doneToday = completed.has(today)
  return { days: streakEnding(completed, doneToday ? today : previousDate(today)), doneToday }
}
