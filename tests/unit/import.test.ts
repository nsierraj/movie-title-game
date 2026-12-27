import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { parse } from 'yaml'
import { parseStarterCatalog } from '../../src/catalog/import-starter.ts'
import { CatalogSchema } from '../../src/catalog/schema.ts'
import type { MovieRecord } from '../../src/game/types.ts'
import { readRepoFile } from './helpers.ts'

const sample = readRepoFile('tests/fixtures/starter-sample.md')
const records = parseStarterCatalog(sample)
const byId = (id: string) => records.find((r) => r.id === id)!

describe('parseStarterCatalog (contracts/catalog-schema.md, import)', () => {
  test('reads 4 movies with ids from the original title and year', () => {
    expect(records.map((r) => r.id)).toEqual([
      'home-alone-1990',
      'some-like-it-hot-1959',
      'pulp-fiction-1994',
      'brokeback-mountain-2005',
    ])
  })

  test('the result passes the catalog schema', () => {
    expect(CatalogSchema.safeParse(records).success).toBe(true)
  })

  test('maps titles, meta and choice rows', () => {
    const m = byId('home-alone-1990')
    expect(m.titles).toEqual({ original: 'Home Alone', mexico: 'Mi pobre angelito', spain: 'Solo en casa' })
    expect([m.year, m.genre, m.rating, m.difficulty]).toEqual([1990, 'comedy', 'PG', 'easy'])
    expect(m.startEn).toEqual({ similar: 'Mi pobre diablillo', literal: 'Solo en casa', spain: null, invented: 'Navidad sin permiso' })
    expect(m.startEs).toEqual({ similar: 'Problem Child', literal: 'My Poor Little Angel', spain: null, invented: 'Left Behind for Christmas' })
    expect(m.sources).toHaveLength(2)
    expect(m.sources[0].url).toMatch(/^https:\/\//)
    expect(m.notes).toContain('Alone at Home')
  })

  test('Pre-1968 becomes NR, and Spain = original becomes null', () => {
    expect(byId('some-like-it-hot-1959').rating).toBe('NR')
    expect(byId('pulp-fiction-1994').titles.spain).toBeNull()
  })

  test('statuses: [x] approved, [ ] draft, drop on the heading dropped', () => {
    expect(byId('home-alone-1990').status).toBe('approved')
    expect(byId('pulp-fiction-1994').status).toBe('approved')
    expect(byId('brokeback-mountain-2005').status).toBe('dropped')
  })

  test('"drop the movie" in prose leaves Some Like It Hot a draft', () => {
    expect(byId('some-like-it-hot-1959').notes).toContain('drop the movie')
    expect(byId('some-like-it-hot-1959').status).toBe('draft')
  })

  test('drop on the Approved line also drops', () => {
    const md = sample.replace(/(### 10\. Some Like It Hot[\s\S]*?)- \[ \] Approved/, '$1- [ ] Approved drop')
    expect(parseStarterCatalog(md).find((r) => r.id === 'some-like-it-hot-1959')!.status).toBe('dropped')
  })

  test('seeds alsoValid and pinned for the starter cases', () => {
    expect(byId('home-alone-1990').alsoValid).toEqual({ es: [], en: ['Alone at Home'] })
    expect(byId('some-like-it-hot-1959').alsoValid.es).toEqual(['Algunos prefieren quemarse', 'Con faldas y a lo loco'])
    expect(byId('pulp-fiction-1994').pinned).toEqual([])
  })

  test('a movie marked both [x] and drop fails', () => {
    const md = sample.replace('### 1. Home Alone', '### 1. Home Alone drop')
    expect(() => parseStarterCatalog(md)).toThrow(/home-alone-1990.*both approved and drop/)
  })

  test('an overview Mexico title that differs from the Right answer cell fails', () => {
    const md = sample.replace('| **Right answer** | **Tiempos violentos** |', '| **Right answer** | **Tiempos violentísimos** |')
    expect(() => parseStarterCatalog(md)).toThrow(/pulp-fiction-1994.*Right answer/)
  })
})

describe('import CLI', () => {
  const run = (args: string[]) =>
    execFileSync('node', ['scripts/import-starter-catalog.ts', ...args], { encoding: 'utf8', stdio: 'pipe' })

  test('writes YAML and prints a status table', () => {
    const out = join(mkdtempSync(join(tmpdir(), 'ntwic-')), 'movies.yaml')
    const stdout = run(['--in', 'tests/fixtures/starter-sample.md', '--out', out])
    expect(stdout).toMatch(/home-alone-1990\s+approved\s+easy\s+2/)
    expect(stdout).toMatch(/brokeback-mountain-2005\s+dropped\s+medium\s+1/)
    const written = parse(readFileSync(out, 'utf8')) as MovieRecord[]
    expect(written.map((r) => r.id)).toEqual(records.map((r) => r.id))
  })

  test('refuses to overwrite an existing output file', () => {
    const out = join(mkdtempSync(join(tmpdir(), 'ntwic-')), 'movies.yaml')
    writeFileSync(out, 'keep me\n')
    expect(() => run(['--in', 'tests/fixtures/starter-sample.md', '--out', out])).toThrow(/already exists/)
    expect(readFileSync(out, 'utf8')).toBe('keep me\n')
    expect(existsSync(out)).toBe(true)
  })
})
