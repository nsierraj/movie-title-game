// Filtered rounds over the API (specs/005-filters/contracts/api.md).
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { catalog, config } from '../../server/context.ts'
import { matches, toRoundFilter, type FilterChoice } from '../../src/game/filter.ts'
import { newDevice, playClassic, playSurvival, post, wrongOf } from './helpers.ts'

// In the 15-movie fixture: 12 movies up to 1999, and 10 rated R or not rated.
const OLD: FilterChoice = { decades: ['before-1980', '1980s', '1990s'], ratings: [] }
const GROWN: FilterChoice = { decades: [], ratings: ['R', 'NR'] }
const idsFor = (f: FilterChoice) => catalog.filter((m) => matches(m, toRoundFilter(f, config))).map((m) => m.id)
const me = async (deviceId: string, now?: string) => (await post('/v1/session', { deviceId, now })).json.me
const start = (deviceId: string, filter: unknown, mode = 'classic') => post('/v1/rounds', { deviceId, mode, lang: 'en', filter })

describe('dealing', () => {
  test('Classic deals only matching movies, without repeats', async () => {
    for (const filter of [OLD, GROWN]) {
      const { reveals, results } = await playClassic(await newDevice(), 'en', { filter })
      const dealt = reveals.map((r) => r.movieId)
      expect(new Set(dealt).size).toBe(10)
      expect(dealt.every((id) => idsFor(filter).includes(id))).toBe(true)
      expect(results.filtered).toBe(true)
    }
  })

  test('Survival ends as completed once the matching movies run out', async () => {
    const { reveals, results } = await playSurvival(await newDevice(), 'es', { filter: GROWN })
    expect(reveals.map((r) => r.movieId).sort()).toEqual(idsFor(GROWN).sort())
    expect(results).toMatchObject({ status: 'completed', filtered: true, board: null, personalBest: null })
  })

  test('refuses too few movies, unknown options and bad shapes, and starts nothing', async () => {
    const id = await newDevice()
    expect(await start(id, { decades: ['2010s'], ratings: [] })).toMatchObject({ status: 400, json: { error: 'too-few-movies' } })
    for (const bad of ['x', {}, { decades: ['1890s'], ratings: [] }, { decades: [], ratings: ['X'] }]) {
      expect(await start(id, bad)).toMatchObject({ status: 400, json: { error: 'bad-request' } })
    }
    expect((await post('/v1/session', { deviceId: id })).json.current).toEqual({})
  })

  test('a choice that leaves nothing out counts as no filter', async () => {
    const all = { decades: config.filters.decades.map((d) => d.id), ratings: ['G', 'PG', 'PG-13', 'R', 'NR'] }
    for (const filter of [all, { decades: [], ratings: [] }]) {
      const { results } = await playClassic(await newDevice(), 'en', { filter })
      expect(results).toMatchObject({ filtered: false, personalBest: { isNew: true } })
    }
  })

  test('the question says nothing about the filter, and the counts hold no titles', async () => {
    const id = await newDevice()
    const q = (await start(id, OLD)).json
    expect(Object.keys(q).sort()).toEqual(['choices', 'choicesLang', 'hintsLeft', 'hud', 'idx', 'mode', 'prompt', 'removed', 'roundId', 'total'])
    const { movieCounts, current } = (await post('/v1/session', { deviceId: id })).json
    expect(current).toEqual({ question: q })
    const numbers = Object.values(movieCounts).flatMap((r: any) => Object.values(r)) as number[]
    expect(numbers.reduce((a, b) => a + b, 0)).toBe(catalog.length)
    expect(Object.keys(movieCounts)).toEqual(config.filters.decades.map((d) => d.id))
  })
})

describe('what a filtered round counts for', () => {
  test('XP, badges and play days, but no personal best, in either mode', async () => {
    const id = await newDevice()
    const low = await playSurvival(id, 'en', { pick: (_i, c) => wrongOf(c) })
    const before = await me(id)
    const run = await playSurvival(id, 'en', { filter: GROWN })
    const round = await playClassic(id, 'en', { filter: OLD })
    expect(run.results.score).toBeGreaterThan(low.results.score)
    expect(run.results.newBadges).not.toContain('the-sequel')
    expect(round.results.newBadges).toContain('full-marquee')
    const after = await me(id)
    expect(after.best).toEqual({ classic: null, survival: low.results.score })
    expect(after.level.xp).toBe(before.level.xp + run.results.xp + round.results.xp)
    const days = (await env.DB.prepare('SELECT mode, rounds FROM play_day WHERE device_id = ? ORDER BY mode').bind(id).all()).results
    expect(days).toEqual([{ mode: 'classic', rounds: 1 }, { mode: 'survival', rounds: 2 }])
    // The next unfiltered run is compared only with the unfiltered one.
    const next = await playSurvival(id, 'en', { pick: (i, c) => (i === 0 ? c : wrongOf(c)) })
    expect(next.results.personalBest).toEqual({ previous: low.results.score, isNew: true })
    expect(next.results.newBadges).toContain('the-sequel')
  })

  test('no place on the Survival board, and no Taquillazo', async () => {
    const now = '2031-06-04T17:00:00Z'
    const [a, b] = [await newDevice(), await newDevice()]
    await post('/v1/nickname', { deviceId: a, name: 'Filtrada', now })
    await post('/v1/nickname', { deviceId: b, name: 'Completa', now })
    await playSurvival(a, 'en', { now, filter: GROWN })
    await playSurvival(b, 'en', { now, pick: (i, c) => (i < 2 ? c : wrongOf(c)) })
    const board = (await post('/v1/board', { deviceId: a, kind: 'survival', now })).json
    expect(board.rows.map((r: any) => r.name)).toEqual(['Completa'])
    expect(board).toMatchObject({ you: null, best: null })
    const later = '2031-06-11T17:00:00Z'
    expect((await me(a, later)).unannounced).not.toContain('blockbuster')
    expect((await post('/v1/board', { deviceId: a, kind: 'survival', now: later })).json.previous.names).toEqual(['Completa'])
  })
})
