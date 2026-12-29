// The daily's movies and streak (specs/003-daily-challenge SC-001, SC-007).
import { describe, expect, test } from 'vitest'
import { parse } from 'yaml'
import { currentStreak, dailyOpen, DAILY_QUESTIONS, pickDaily, previousDate, streakEnding } from '../../src/game/daily.ts'
import { createRng } from '../../src/game/random.ts'
import { DIFFICULTIES, type MovieRecord } from '../../src/game/types.ts'
import { loadConfig, readRepoFile } from './helpers.ts'

const config = loadConfig()
const approved = (parse(readRepoFile('catalog/movies.yaml')) as MovieRecord[]).filter((m) => m.status === 'approved')
const dayAfter = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/** `days` dailies in a row from the real catalog, as movie IDs. */
function season(days: number, seed: number) {
  const rng = createRng(seed)
  const lastUsed: Record<string, string> = {}
  const out: { date: string; movies: MovieRecord[] }[] = []
  for (let date = '2026-12-28'; out.length < days; date = dayAfter(date)) {
    const movies = pickDaily(approved, config, lastUsed, rng) as MovieRecord[]
    for (const m of movies) lastUsed[m.id] = date
    out.push({ date, movies })
  }
  return out
}

describe('pickDaily', () => {
  test.each([1, 2, 3])('60 dates: right mix, easy to hard, no repeat within 6 days (seed %i)', (seed) => {
    const last = new Map<string, number>()
    season(60, seed).forEach(({ movies }, day) => {
      expect(movies.map((m) => m.difficulty)).toEqual(DIFFICULTIES.flatMap((d) => Array(config.daily.mix[d]).fill(d)))
      expect(new Set(movies.map((m) => m.id)).size).toBe(DAILY_QUESTIONS)
      for (const m of movies) {
        if (last.has(m.id)) expect(day - last.get(m.id)!, m.id).toBeGreaterThanOrEqual(6)
        last.set(m.id, day)
      }
    })
  })

  test('every approved movie gets its turn before any of its difficulty comes back', () => {
    const easy = approved.filter((m) => m.difficulty === 'easy').length
    const shown = season(easy / config.daily.mix.easy, 9).flatMap((d) => d.movies.filter((m) => m.difficulty === 'easy').map((m) => m.id))
    expect(new Set(shown).size).toBe(easy)
  })

  test('refuses a catalog too small for the mix', () => {
    expect(() => pickDaily(approved.filter((m) => m.difficulty !== 'hard'), config, {}, createRng(1))).toThrow(/hard/)
  })
})

describe('streak', () => {
  const run = (from: string, days: number) => {
    const out = [from]
    while (out.length < days) out.push(dayAfter(out.at(-1)!))
    return new Set(out)
  }

  test.each([
    ['a new year', '2026-12-29', '2027-01-04'],
    ['the spring clock change', '2027-03-11', '2027-03-17'],
    ['the fall clock change', '2026-10-29', '2026-11-04'],
    ['a leap day', '2028-02-26', '2028-03-03'],
  ])('7 dates in a row across %s', (_what, from, to) => {
    expect(streakEnding(run(from, 7), to)).toBe(7)
  })

  test('a missed day breaks it', () => {
    const dates = run('2027-01-01', 7)
    dates.delete('2027-01-04')
    expect(streakEnding(dates, '2027-01-07')).toBe(3)
  })

  test('it holds until today is over, then drops to 0', () => {
    const dates = run('2027-01-01', 3)
    expect(currentStreak(dates, '2027-01-03')).toEqual({ days: 3, doneToday: true })
    expect(currentStreak(dates, '2027-01-04')).toEqual({ days: 3, doneToday: false })
    expect(currentStreak(dates, '2027-01-05')).toEqual({ days: 0, doneToday: false })
  })
})

test('an attempt is open on its date and the next', () => {
  expect(previousDate('2027-01-01')).toBe('2026-12-31')
  expect(dailyOpen('2026-12-31', '2026-12-31')).toBe(true)
  expect(dailyOpen('2026-12-31', '2027-01-01')).toBe(true)
  expect(dailyOpen('2026-12-31', '2027-01-02')).toBe(false)
  expect(dailyOpen('2027-01-02', '2027-01-01')).toBe(false)
})
