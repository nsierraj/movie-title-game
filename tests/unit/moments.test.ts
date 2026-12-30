import { expect, test } from 'vitest'
import type { Results } from '../../src/api/types.ts'
import { isNewRecord, isPerfect, isSpecial, isStreakMilestone } from '../../src/ui/moments.ts'

/** An ordinary round: nothing to celebrate. */
const results = (over: Partial<Results> = {}): Results => ({
  roundId: 'r', mode: 'classic', status: 'finished', correct: 7, answered: 10, score: 900, xp: 90,
  level: { level: 2 } as Results['level'], levelUp: false, filtered: false, personalBest: { previous: 1000, isNew: false },
  newBadges: [], daily: null, board: null, missed: [], ...over,
})
const daily = (streak: number) => results({ mode: 'daily', personalBest: null, daily: { date: '2027-01-01', marks: [true, false], streak } })

test('an ordinary round is not special', () => {
  expect(isSpecial(results())).toBe(false)
  expect(isSpecial(results({ personalBest: null }))).toBe(false)
})

test('a level, a badge, a perfect round and a beaten record are', () => {
  expect(isSpecial(results({ levelUp: true }))).toBe(true)
  expect(isSpecial(results({ newBadges: ['opening-night'] }))).toBe(true)
  expect(isPerfect(results({ correct: 10 }))).toBe(true)
  expect(isSpecial(results({ correct: 10 }))).toBe(true)
  expect(isSpecial(results({ personalBest: { previous: 800, isNew: true } }))).toBe(true)
})

test('a first round has no record to beat, and no answers is not perfect', () => {
  expect(isNewRecord(results({ personalBest: { previous: null, isNew: true } }))).toBe(false)
  expect(isPerfect(results({ correct: 0, answered: 0 }))).toBe(false)
})

test('streaks count only on their milestones', () => {
  expect(Array.from({ length: 101 }, (_, n) => n).filter((n) => isStreakMilestone(daily(n)))).toEqual([3, 7, 14, 30, 50, 100])
  expect(isSpecial(daily(4))).toBe(false)
})
