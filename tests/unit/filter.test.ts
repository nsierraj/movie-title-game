// Filters over the real catalog (specs/005-filters SC-001, SC-002).
import { parse } from 'yaml'
import { describe, expect, test } from 'vitest'
import { dealRound } from '../../src/game/deal.ts'
import { countMatching, countMovies, matches, NO_FILTER, parseChoice, RATINGS, toRoundFilter, type FilterChoice } from '../../src/game/filter.ts'
import { createRng } from '../../src/game/random.ts'
import { nextMovie } from '../../src/game/survival.ts'
import type { MovieRecord } from '../../src/game/types.ts'
import { loadConfig, readRepoFile } from './helpers.ts'

const config = loadConfig()
const movies = (parse(readRepoFile('catalog/movies.yaml')) as MovieRecord[]).filter((m) => m.status === 'approved')
const ids = config.filters.decades.map((d) => d.id)
const subsets = <T>(items: readonly T[]): T[][] => items.reduce<T[][]>((all, x) => [...all, ...all.map((s) => [...s, x])], [[]])
const every: FilterChoice[] = subsets(ids).flatMap((decades) => subsets(RATINGS).map((ratings) => ({ decades, ratings })))
const poolOf = (c: FilterChoice) => movies.filter((m) => matches(m, toRoundFilter(c, config)))

test('the count shown equals the matching movies, for all 1,024 combinations', () => {
  const counts = countMovies(movies, config)
  expect(every).toHaveLength(1024)
  for (const c of every) expect(countMatching(counts, c), JSON.stringify(c)).toBe(poolOf(c).length)
  expect(countMatching(counts, NO_FILTER)).toBe(movies.length)
})

test('1,000 filtered rounds: only matching movies, full length, easy to hard, no repeats', () => {
  const valid = every.filter((c) => poolOf(c).length >= config.filters.minMovies)
  const rank = { easy: 0, medium: 1, hard: 2 }
  for (let i = 0; i < 1000; i++) {
    const pool = poolOf(valid[i % valid.length])
    const round = dealRound(pool, config, {}, i % 2 ? 'en' : 'es', createRng(i))
    expect(round).toHaveLength(config.classic.questionsPerRound)
    expect(new Set(round.map((q) => q.movieId)).size).toBe(round.length)
    expect(round.every((q) => pool.includes(q.movie as MovieRecord))).toBe(true)
    const order = round.map((q) => rank[q.movie.difficulty])
    expect(order).toEqual([...order].sort())
  }
})

test('Survival uses every matching movie once, then stops', () => {
  const pool = poolOf({ decades: ['before-1980'], ratings: [] })
  const used = new Set<string>()
  for (let i = 0; i < pool.length; i++) used.add(nextMovie(pool, used, i, config, {}, createRng(i))!.id)
  expect(used.size).toBe(pool.length)
  expect(nextMovie(pool, used, pool.length, config, {}, createRng(1))).toBeNull()
})

describe('parsing a choice', () => {
  test('accepts known options and refuses anything else', () => {
    expect(parseChoice({ decades: ['1990s'], ratings: ['G', 'NR'] }, config)).toEqual({ decades: ['1990s'], ratings: ['G', 'NR'] })
    for (const bad of [null, 'x', {}, { decades: ['1990s'] }, { decades: ['1890s'], ratings: [] }, { decades: [], ratings: ['X'] }, { decades: 'a', ratings: [] }]) {
      expect(parseChoice(bad, config), JSON.stringify(bad)).toBeNull()
    }
  })
})
