// The review tool's file edits and checks (specs/009-review-tool).
import { describe, expect, test } from 'vitest'
import { parse } from 'yaml'
import { catalogProblems, movieIssues, replaceMovie } from '../../src/catalog/review.ts'
import type { MovieRecord } from '../../src/game/types.ts'
import { en } from '../../src/i18n/en.ts'
import { es } from '../../src/i18n/es.ts'
import { loadConfig, loadFixtureCatalog, readRepoFile } from './helpers.ts'

const keys = { en: Object.keys(en), es: Object.keys(es) }
const text = readRepoFile('catalog/movies.yaml')
const records = parse(text) as MovieRecord[]
const copy = (r: MovieRecord) => structuredClone(r)

/** Lines of `b` that aren't in `a` at the same place, when both have as many lines. */
const changed = (a: string, b: string) => {
  const [x, y] = [a.split('\n'), b.split('\n')]
  expect(y.length).toBe(x.length)
  return y.filter((line, i) => line !== x[i])
}

describe('replaceMovie on the real catalog', () => {
  test('a movie changed and changed back leaves the file as it was', () => {
    // Three are enough: each edit reads the whole file, and CI is slow.
    for (const i of [0, 75, records.length - 1]) {
      const changedOnce = replaceMovie(text, { ...copy(records[i]), status: 'draft', year: 1950 })
      expect(replaceMovie(changedOnce, records[i]), records[i].id).toBe(text)
    }
  })

  test('changes only the lines of the fields that changed', () => {
    for (const i of [0, 70, records.length - 1]) {
      const r = copy(records[i])
      r.titles.mexico = '¿Qué: "cambio"?'
      r.status = r.status === 'draft' ? 'approved' : 'draft'
      const next = replaceMovie(text, r)
      expect(changed(text, next)).toHaveLength(2)
      expect((parse(next) as MovieRecord[])[i]).toEqual(r)
    }
  })

  test('lists grow and shrink, and notes come and go', () => {
    const r = copy(records[3])
    r.sources.push({ label: 'Third', url: 'https://example.com/a#b' })
    r.alsoValid.es = ['Una', 'Dos: tres']
    r.pinned = ['literal']
    r.tmdbId = 15121
    delete r.notes
    const next = replaceMovie(text, r)
    expect(parse(next)).toEqual(records.map((x) => (x.id === r.id ? r : x)))
    expect(next.startsWith(text.slice(0, text.indexOf(`- id: ${r.id}`)))).toBe(true)
    expect(next.endsWith(text.slice(text.indexOf(`- id: ${records[4].id}`)))).toBe(true)
    expect(parse(replaceMovie(next, records[3]))).toEqual(records)
  })

  test('comments and odd formatting elsewhere stay', () => {
    const odd = text.replace('- id: die-hard-1988', '# keep me\n- id:   die-hard-1988   # and me')
    const r = copy(records[0])
    r.year = 1991
    expect(changed(odd, replaceMovie(odd, r))).toEqual(['  year: 1991'])
  })

  test('an unknown movie is refused', () => {
    expect(() => replaceMovie(text, { ...copy(records[0]), id: 'nope-2000' })).toThrow('nope-2000')
  })
})

describe('movieIssues', () => {
  const config = loadConfig()
  const good = () => copy(loadFixtureCatalog().find((r) => r.id === 'the-sound-of-music-1965')!)
  const errors = (r: MovieRecord) => movieIssues(r, config, keys).filter((i) => i.level === 'error').map((i) => i.code)

  test('a good movie has none, whatever its status', () => {
    expect(errors(good())).toEqual([])
    expect(errors({ ...good(), status: 'draft' })).toEqual([])
  })

  test.each<[string, (r: MovieRecord) => void]>([
    ['RC-01', (r) => (r.titles.mexico = '')],
    ['RC-01', (r) => (r.titles.mexico = r.titles.original)],
    ['RC-03', (r) => (r.sources = r.sources.slice(0, 1))],
    ['RC-04', (r) => (r.startEn.similar = r.titles.mexico)],
    ['RC-05', (r) => (r.alsoValid.es = [r.startEn.literal!])],
    ['RC-06', (r) => (r.titles.spain = null)],
    ['RC-07', (r) => Object.assign(r.startEn, { similar: null, invented: null })],
    ['RC-08', (r) => ((r.pinned = ['literal']), (r.startEn.literal = null))],
  ])('%s blocks it, also as a draft', (code, spoil) => {
    const r = good()
    r.status = 'draft'
    spoil(r)
    expect(errors(r)).toContain(code)
  })

  test('a year outside the decade filters blocks it', () => {
    const cfg = structuredClone(config)
    cfg.filters.decades = [{ id: '1990s', from: 1990 }]
    expect(movieIssues(good(), cfg, keys).map((i) => i.code)).toContain('RC-13')
  })
})

test('catalogProblems names each minimum that is not met', () => {
  const config = loadConfig()
  expect(catalogProblems(records, config, keys)).toEqual([])
  const fewer = records.map((r) => (r.id === 'die-hard-1988' ? { ...r, status: 'dropped' as const } : r))
  const [need, have] = [config.release.minPerDifficulty.easy, records.filter((r) => r.status === 'approved' && r.difficulty === 'easy').length]
  if (have === need) expect(catalogProblems(fewer, config, keys)).toEqual([`easy: ${have - 1} approved, ${need} required (short 1)`])
})
