// Every round badge has a case that earns it and one that just misses (spec SC-003;
// contracts/config-schema.md "Badges"). Thresholds come from config.
import { BADGE_ART } from '../../src/ui/badge-art.ts'
import { describe, expect, test } from 'vitest'
import { easternDay } from '../../server/day.ts'
import { addRound, badgeProgress, badgesEarned, type FinishedRound, type Snapshot } from '../../src/game/badges.ts'
import type { BadgeRule, Choice, SourceType } from '../../src/game/types.ts'
import { loadConfig } from './helpers.ts'

const config = loadConfig()
const badge = (id: string) => config.badges.find((b) => b.id === id)!
const n = (id: string) => badge(id).n!

const fresh: Snapshot = {
  roundsFinished: 0,
  spainRejected: 0,
  literalPicked: 0,
  langs: [],
  lastDay: null,
  best: { classic: null, survival: null },
  moviesCorrect: new Set(),
  classicByDay: {},
  dailyStreak: 0,
}

const right: Choice = { text: 'right', lang: 'es-MX', correct: true, types: [] }
const wrong = (...types: SourceType[]): Choice => ({ text: types.join('+'), lang: 'es-MX', correct: false, types })
const plain = [right, wrong('similar'), wrong('invented'), wrong('invented')]
let serial = 0
/** An answer to a new movie: choice 0 is right, 1 is wrong. */
const ans = (ok: boolean, choices = plain, choice = ok ? 0 : 1) => ({ movieId: `movie-${serial++}`, choices, choice })
const run = (...parts: [boolean, number][]) => parts.flatMap(([ok, count]) => Array.from({ length: count }, () => ans(ok)))

const round = (over: Partial<FinishedRound> = {}): FinishedRound => ({
  mode: 'classic',
  lang: 'en',
  score: 500,
  day: '2026-12-28',
  livesAtStart: null,
  answers: run([true, 5], [false, 5]),
  ...over,
})
const survival = (answers: FinishedRound['answers'], over: Partial<FinishedRound> = {}) =>
  round({ mode: 'survival', livesAtStart: config.survival.lives, answers, ...over })

const earned = (r: FinishedRound, before: Partial<Snapshot> = {}) => {
  const b = { ...fresh, ...before }
  return badgesEarned(b, r, addRound(b, r), config)
}

describe('counted over rounds', () => {
  test.each(['opening-night', 'marathon'])('%s: the nth finished round, not the one before', (id) => {
    expect(earned(round(), { roundsFinished: n(id) - 1 })).toContain(id)
    expect(earned(round(), { roundsFinished: n(id) - 2 })).not.toContain(id)
  })

  test('double-feature: both starting languages, not the same one twice', () => {
    expect(earned(round({ lang: 'es' }), { langs: ['en'] })).toContain('double-feature')
    expect(earned(round({ lang: 'en' }), { langs: ['en'] })).not.toContain('double-feature')
  })

  test('not-from-madrid: the nth rejection; a question with no Spain choice does not count', () => {
    const withSpain = [right, wrong('spain'), wrong('similar'), wrong('invented')]
    const before = { spainRejected: n('not-from-madrid') - 1 }
    expect(earned(round({ answers: [ans(true, withSpain)] }), before)).toContain('not-from-madrid')
    expect(earned(round({ answers: [ans(false, withSpain, 2)] }), before)).toContain('not-from-madrid')
    expect(earned(round({ answers: [ans(false, withSpain, 1)] }), before)).not.toContain('not-from-madrid')
    expect(earned(round({ answers: [ans(true)] }), before)).not.toContain('not-from-madrid')
  })

  test('lost-in-translation: a choice both literal and Spain counts once as literal (Home Alone)', () => {
    const both = [right, wrong('literal', 'spain'), wrong('similar'), wrong('invented')]
    const r = round({ answers: [ans(false, both, 1)] })
    expect(addRound(fresh, r)).toMatchObject({ literalPicked: 1, spainRejected: 0 })
    expect(earned(r, { literalPicked: n('lost-in-translation') - 1 })).toContain('lost-in-translation')
    expect(earned(r, { literalPicked: n('lost-in-translation') - 2 })).not.toContain('lost-in-translation')
    // Shown but not picked is no literal pick.
    expect(addRound(fresh, round({ answers: [ans(true, both)] }))).toMatchObject({ literalPicked: 0, spainRejected: 1 })
  })

  test('movie-buff: n different movies; one already answered right adds nothing', () => {
    const known = new Set(Array.from({ length: n('movie-buff') - 1 }, (_, i) => `known-${i}`))
    expect(earned(round({ answers: [ans(true)] }), { moviesCorrect: known })).toContain('movie-buff')
    expect(earned(round({ answers: [ans(false)] }), { moviesCorrect: known })).not.toContain('movie-buff')
    const repeat = { ...ans(true), movieId: 'known-0' }
    expect(earned(round({ answers: [repeat, repeat] }), { moviesCorrect: known })).not.toContain('movie-buff')
  })
})

describe('days', () => {
  const day = (iso: string) => easternDay(iso, config.dayTimeZone)

  test('large-popcorn: n Classic rounds on one Eastern day, not split by midnight', () => {
    const lateEvening = day('2026-12-29T04:59:00Z') // 11:59 PM Eastern on the 28th
    const afterMidnight = day('2026-12-29T05:01:00Z')
    expect(afterMidnight).not.toBe(lateEvening)
    const before = { classicByDay: { [lateEvening]: n('large-popcorn') - 1 } }
    expect(earned(round({ day: lateEvening }), before)).toContain('large-popcorn')
    expect(earned(round({ day: afterMidnight }), before)).not.toContain('large-popcorn')
    expect(earned(survival(run([false, 3]), { day: lateEvening }), before)).not.toContain('large-popcorn')
  })

  test.each([
    ['spring', '2027-03-08T04:30:00Z', '2027-03-22T03:30:00Z', '2027-03-21T03:30:00Z'],
    ['fall', '2026-10-26T03:30:00Z', '2026-11-09T04:30:00Z', '2026-11-08T04:30:00Z'],
  ])('the-return: n calendar days away across the %s clock change, not n − 1', (_when, last, back, tooSoon) => {
    expect(n('the-return')).toBe(14) // the dates above are 14 and 13 days apart
    expect(earned(round({ day: day(back) }), { lastDay: day(last) })).toContain('the-return')
    expect(earned(round({ day: day(tooSoon) }), { lastDay: day(last) })).not.toContain('the-return')
  })

  test('the-return needs an earlier round', () => {
    expect(earned(round())).not.toContain('the-return')
  })
})

describe('one Classic round', () => {
  const total = config.classic.questionsPerRound
  test('full-marquee: every answer right, not one short', () => {
    expect(earned(round({ answers: run([true, total]) }))).toContain('full-marquee')
    expect(earned(round({ answers: run([true, total - 1], [false, 1]) }))).not.toContain('full-marquee')
    expect(earned(survival(run([true, total])))).not.toContain('full-marquee')
  })

  test('lost-both-ways: none right, not one', () => {
    expect(earned(round({ answers: run([false, total]) }))).toContain('lost-both-ways')
    expect(earned(round({ answers: run([true, 1], [false, total - 1]) }))).not.toContain('lost-both-ways')
    expect(earned(survival(run([false, 3])))).not.toContain('lost-both-ways')
  })
})

describe('one Survival run', () => {
  const { lives } = config.survival
  test('hard-to-beat: n right in one run', () => {
    const k = n('hard-to-beat')
    expect(earned(survival(run([true, k], [false, lives])))).toContain('hard-to-beat')
    expect(earned(survival(run([true, k - 1], [false, lives])))).not.toContain('hard-to-beat')
    expect(earned(round({ answers: run([true, k]) }))).not.toContain('hard-to-beat')
  })

  test('not-a-scratch: the first n right, not a miss at question n', () => {
    const k = n('not-a-scratch')
    expect(earned(survival(run([true, k], [false, lives])))).toContain('not-a-scratch')
    expect(earned(survival(run([true, k - 1], [false, 1], [true, 5], [false, lives - 1])))).not.toContain('not-a-scratch')
    expect(earned(survival(run([true, k - 1])))).not.toContain('not-a-scratch')
  })

  test('happy-ending: n in a row on the last life', () => {
    const k = n('happy-ending')
    expect(earned(survival(run([false, lives - 1], [true, k], [false, 1])))).toContain('happy-ending')
    expect(earned(survival(run([false, lives - 1], [true, k - 1], [false, 1])))).not.toContain('happy-ending')
    // A streak that began before the last life doesn't count.
    expect(earned(survival(run([true, k], [false, lives - 1], [true, 1], [false, 1])))).not.toContain('happy-ending')
  })
})

test('the-sequel: beats an earlier best in the same mode; a first round or an equal score does not', () => {
  const best = (classic: number | null, surv: number | null) => ({ best: { classic, survival: surv } })
  expect(earned(round({ score: 501 }), best(500, null))).toContain('the-sequel')
  expect(earned(round({ score: 500 }), best(500, null))).not.toContain('the-sequel')
  expect(earned(round({ score: 500 }), best(null, 100))).not.toContain('the-sequel')
})

describe('the daily', () => {
  const daily = (dailyStreak: number, over: Partial<FinishedRound> = {}) => round({ mode: 'daily', dailyStreak, answers: run([true, 5]), ...over })

  test.each(['all-day-ticket', 'cult-classic'])('%s: n days in a row, not n − 1', (id) => {
    expect(earned(daily(n(id)))).toContain(id)
    expect(earned(daily(n(id) - 1))).not.toContain(id)
    // Another mode never awards it, whatever the streak stands at.
    expect(earned(round(), { dailyStreak: n(id) })).not.toContain(id)
  })

  test('counts for badges not tied to a mode, and for none that name one (003 FR-011, FR-012)', () => {
    const before = { best: { classic: 1, survival: 1 }, classicByDay: { '2026-12-28': n('large-popcorn') }, langs: ['en' as const] }
    const got = earned(daily(1, { lang: 'es', score: 950 }), before)
    expect(got).toEqual(expect.arrayContaining(['opening-night', 'double-feature']))
    for (const id of ['full-marquee', 'the-sequel', 'large-popcorn']) expect(got).not.toContain(id)
    expect(earned(daily(1, { answers: run([false, 5]) }))).not.toContain('lost-both-ways')
    expect(addRound({ ...fresh, ...before }, daily(1, { score: 950 })).best).toEqual(before.best)
  })
})

test('film-critic never comes from a round', () => {
  expect(earned(round({ answers: run([true, 10]) }))).not.toContain('film-critic')
})

test('badgeProgress counts toward the running totals only, capped at the goal', () => {
  const s = { ...fresh, roundsFinished: 7, spainRejected: 999, literalPicked: 2, moviesCorrect: new Set(['a', 'b']), dailyStreak: 3 }
  expect(badgeProgress(badge('marathon'), s)).toEqual({ n: 7, of: n('marathon') })
  expect(badgeProgress(badge('not-from-madrid'), s)).toEqual({ n: n('not-from-madrid'), of: n('not-from-madrid') })
  expect(badgeProgress(badge('lost-in-translation'), s)).toEqual({ n: 2, of: n('lost-in-translation') })
  expect(badgeProgress(badge('movie-buff'), s)).toEqual({ n: 2, of: n('movie-buff') })
  expect(badgeProgress(badge('all-day-ticket'), s)).toEqual({ n: 3, of: n('all-day-ticket') })
  const counted: BadgeRule[] = ['dailyStreak', 'roundsFinished', 'spainRejected', 'literalPicked', 'distinctMoviesCorrect']
  for (const b of config.badges) {
    if (!counted.includes(b.rule) || b.n === 1) expect(badgeProgress(b, s), b.id).toBeUndefined()
  }
})

describe('hints (011 FR-008)', () => {
  const hinted = (ok = true, choices = plain, removed = [2, 3]) => ({ ...ans(ok, choices), removed })

  test('full-marquee needs a round without one', () => {
    expect(earned(round({ answers: run([true, 10]) }))).toContain('full-marquee')
    expect(earned(round({ answers: [...run([true, 9]), hinted()] }))).not.toContain('full-marquee')
  })

  test('not-a-scratch needs its first answers without one; later ones may have it', () => {
    const first = run([true, n('not-a-scratch') - 1])
    expect(earned(survival([...first, hinted()]))).not.toContain('not-a-scratch')
    expect(earned(survival([...first, ans(true), hinted()]))).toContain('not-a-scratch')
  })

  test('hard-to-beat and happy-ending still count', () => {
    const answers = Array.from({ length: n('hard-to-beat') }, () => hinted())
    expect(earned(survival(answers, { livesAtStart: 1 }))).toEqual(expect.arrayContaining(['hard-to-beat', 'happy-ending']))
  })

  test("Spain's title counts as rejected only if it was still there", () => {
    const spain = [right, wrong('similar'), wrong('spain'), wrong('invented')]
    expect(addRound(fresh, round({ answers: [hinted(true, spain)] })).spainRejected).toBe(0)
    expect(addRound(fresh, round({ answers: [hinted(true, spain, [1, 3])] })).spainRejected).toBe(1)
  })
})

test('every badge in the config has a drawing, and no drawing is left over', () => {
  expect(Object.keys(BADGE_ART).sort()).toEqual(loadConfig().badges.map((b) => b.id).sort())
})
