import { describe, expect, test } from 'vitest'
import { CatalogSchema, GameConfigSchema, MovieRecordSchema } from '../../src/catalog/schema.ts'
import { fixtureMovie, loadConfig, loadFixtureCatalog } from './helpers.ts'

describe('MovieRecordSchema (contracts/catalog-schema.md)', () => {
  test('every fixture record is valid', () => {
    expect(CatalogSchema.safeParse(loadFixtureCatalog()).success).toBe(true)
  })

  const bad: Array<[string, (r: Record<string, any>) => void]> = [
    ['bad id pattern', (r) => { r.id = 'Home Alone' }],
    ['id without year', (r) => { r.id = 'home-alone' }],
    ['unknown status', (r) => { r.status = 'live' }],
    ['year out of range', (r) => { r.year = 1850 }],
    ['unknown genre', (r) => { r.genre = 'horror' }],
    ['unknown rating', (r) => { r.rating = 'Pre-1968' }],
    ['unknown difficulty', (r) => { r.difficulty = 'expert' }],
    ['empty original title', (r) => { r.titles.original = '' }],
    ['original equals mexico once normalized', (r) => { r.titles.mexico = 'home alone!' }],
    ['missing alsoValid list', (r) => { delete r.alsoValid.en }],
    ['missing startEn key', (r) => { delete r.startEn.invented }],
    ['non-https source url', (r) => { r.sources[0].url = 'http://example.com' }],
    ['repeated pinned type', (r) => { r.pinned = ['literal', 'literal'] }],
    ['unknown pinned type', (r) => { r.pinned = ['poster'] }],
  ]
  for (const [name, mutate] of bad) {
    test(`rejects ${name}`, () => {
      const r = fixtureMovie('home-alone-1990') as unknown as Record<string, any>
      mutate(r)
      expect(MovieRecordSchema.safeParse(r).success).toBe(false)
    })
  }

  test('rejects duplicate ids in the catalog', () => {
    const r = fixtureMovie('home-alone-1990')
    expect(CatalogSchema.safeParse([r, r]).success).toBe(false)
  })
})

describe('GameConfigSchema (contracts/config-schema.md)', () => {
  test('config/game.yaml is valid', () => {
    expect(GameConfigSchema.safeParse(loadConfig()).success).toBe(true)
  })

  const bad: Array<[string, (c: Record<string, any>) => void]> = [
    ['mix not summing to questionsPerRound', (c) => { c.classic.mix.hard = 3 }],
    ['negative mix value', (c) => { c.classic.mix.easy = -1; c.classic.mix.medium = 9 }],
    ['borrowOrder listing itself', (c) => { c.classic.borrowOrder.easy = ['easy', 'hard'] }],
    ['borrowOrder with repeats', (c) => { c.classic.borrowOrder.hard = ['medium', 'medium'] }],
    ['perQuestion other than 4', (c) => { c.choices.perQuestion = 5 }],
    ['lengthWarning.min not below 1', (c) => { c.lengthWarning.min = 1.2 }],
    ['lengthWarning.max not above 1', (c) => { c.lengthWarning.max = 0.9 }],
    ['lengthWarning.min zero', (c) => { c.lengthWarning.min = 0 }],
  ]
  for (const [name, mutate] of bad) {
    test(`rejects ${name}`, () => {
      const c = structuredClone(loadConfig()) as unknown as Record<string, any>
      mutate(c)
      expect(GameConfigSchema.safeParse(c).success).toBe(false)
    })
  }
})
