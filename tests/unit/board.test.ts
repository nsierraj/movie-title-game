// Weeks and ranking (specs/004-leaderboards, SC-003 and SC-004).
import { describe, expect, test } from 'vitest'
import { addDays, lastDayOf, periodBefore, periodOf, rankEntries, weekOf } from '../../src/game/board.ts'

const entry = (deviceId: string, score: number, ms: number) => ({ deviceId, name: deviceId.toUpperCase(), score, ms })
const places = (list: ReturnType<typeof rankEntries>) => list.map((e) => `${e.rank}:${e.deviceId}`)

describe('weeks', () => {
  test('run from Monday to Sunday', () => {
    expect(weekOf('2026-12-28')).toBe('2026-12-28') // a Monday
    expect(weekOf('2026-12-29')).toBe('2026-12-28')
    expect(weekOf('2027-01-03')).toBe('2026-12-28') // Sunday, across the year
    expect(weekOf('2027-01-04')).toBe('2027-01-04')
  })
  test('are unmoved by daylight saving and leap days', () => {
    expect(weekOf('2027-03-14')).toBe('2027-03-08')
    expect(weekOf('2027-11-07')).toBe('2027-11-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
  test('periods', () => {
    expect(periodOf('daily', '2026-12-30')).toBe('2026-12-30')
    expect(periodOf('survival', '2026-12-30')).toBe('2026-12-28')
    expect([lastDayOf('daily', '2026-12-28'), lastDayOf('survival', '2026-12-28')]).toEqual(['2026-12-28', '2027-01-03'])
    expect([periodBefore('daily', '2027-01-01'), periodBefore('survival', '2027-01-04')]).toEqual(['2026-12-31', '2026-12-28'])
  })
})

describe('ranking', () => {
  test('score first, then the shorter time', () => {
    expect(places(rankEntries([entry('a', 500, 10), entry('b', 900, 99), entry('c', 900, 98)]))).toEqual(['1:c', '2:b', '3:a'])
  })
  test('an exact tie shares the rank and skips the next', () => {
    expect(places(rankEntries([entry('b', 900, 5), entry('a', 900, 5), entry('c', 0, 1)]))).toEqual(['1:a', '1:b', '3:c'])
  })
  test('one entry per player: the best run, by score and then time', () => {
    const list = rankEntries([entry('a', 300, 5), entry('a', 700, 50), entry('a', 700, 40), entry('b', 400, 1)])
    expect(list.map((e) => [e.rank, e.deviceId, e.score, e.ms])).toEqual([[1, 'a', 700, 40], [2, 'b', 400, 1]])
  })
  test('200 entries, and none', () => {
    const list = rankEntries(Array.from({ length: 200 }, (_, i) => entry(`d${i}`, i * 10, 1000)))
    expect(list.map((e) => e.rank)).toEqual(Array.from({ length: 200 }, (_, i) => i + 1))
    expect(list[0].score).toBe(1990)
    expect(rankEntries([])).toEqual([])
  })
})
