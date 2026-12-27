import { describe, expect, test } from 'vitest'
import { buildChoiceOptions, pickChoices } from '../../src/game/choices.ts'
import { createRng } from '../../src/game/random.ts'
import type { MovieRecord } from '../../src/game/types.ts'
import { fixtureMovie, loadConfig, loadFixtureCatalog } from './helpers.ts'

const config = loadConfig()
const wrongCount = config.choices.perQuestion - 1
const codes = (issues: { code: string }[]) => issues.map((i) => i.code)

describe('buildChoiceOptions (research R5)', () => {
  test('every approved fixture movie builds without errors in both languages', () => {
    for (const movie of loadFixtureCatalog().filter((m) => m.status === 'approved')) {
      for (const start of ['en', 'es'] as const) {
        const { errors, options } = buildChoiceOptions(movie, start, config)
        expect(errors, `${movie.id} start=${start}`).toEqual([])
        expect(options.length).toBeGreaterThanOrEqual(wrongCount)
      }
    }
  })

  test('Home Alone (en): literal and Spain merge into one choice with both types', () => {
    const { options } = buildChoiceOptions(fixtureMovie('home-alone-1990'), 'en', config)
    const soloEnCasa = options.filter((o) => o.text === 'Solo en casa')
    expect(soloEnCasa).toHaveLength(1)
    expect(soloEnCasa[0].types.sort()).toEqual(['literal', 'spain'])
  })

  test('duplicate texts across types count once (normalized)', () => {
    const m = fixtureMovie('die-hard-1988')
    m.startEn.invented = '¡Arma Mortal!'
    const { options, errors } = buildChoiceOptions(m, 'en', config)
    expect(errors).toEqual([])
    const merged = options.find((o) => o.text === 'Arma mortal')
    expect(merged?.types.sort()).toEqual(['invented', 'similar'])
    expect(options).toHaveLength(3)
  })

  test('Pulp Fiction: no Spain choice', () => {
    for (const start of ['en', 'es'] as const) {
      const { options } = buildChoiceOptions(fixtureMovie('pulp-fiction-1994'), start, config)
      expect(options.some((o) => o.types.includes('spain'))).toBe(false)
    }
  })

  test('RC-04: a wrong choice equal to the correct answer is an error', () => {
    const m = fixtureMovie('die-hard-1988')
    m.startEs.literal = 'Die hard!'
    expect(codes(buildChoiceOptions(m, 'es', config).errors)).toContain('RC-04')
  })

  test('RC-05: a wrong choice matching alsoValid is an error', () => {
    const m = fixtureMovie('the-fast-and-the-furious-2001')
    m.startEn.literal = 'Rapidos y Furiosos'
    expect(codes(buildChoiceOptions(m, 'en', config).errors)).toContain('RC-05')
  })

  test('RC-06: a Spain option while Spain kept the original title is an error', () => {
    const m = fixtureMovie('pulp-fiction-1994')
    m.startEn.spain = 'Pulp Fiction (España)'
    expect(codes(buildChoiceOptions(m, 'en', config).errors)).toContain('RC-06')
  })

  test('RC-06: a Spain option while Spain shares the Mexican title is an error', () => {
    const m = fixtureMovie('die-hard-1988')
    m.titles.spain = 'Duro de matar'
    expect(codes(buildChoiceOptions(m, 'en', config).errors)).toContain('RC-06')
  })

  test('RC-07: fewer than three wrong choices is an error', () => {
    const m = fixtureMovie('pulp-fiction-1994')
    m.startEn.invented = null
    expect(codes(buildChoiceOptions(m, 'en', config).errors)).toContain('RC-07')
  })

  test('RC-08: a pinned type with no option is an error', () => {
    const m = fixtureMovie('the-fast-and-the-furious-2001')
    m.pinned = ['literal']
    expect(codes(buildChoiceOptions(m, 'en', config).errors)).toContain('RC-08')
  })

  test('RC-11: a length ratio outside the config bounds is a warning, not an error', () => {
    const m = fixtureMovie('die-hard-1988')
    m.titles.mexico = 'Duro de matar: la historia más larga jamás contada en Navidad'
    const { errors, warnings } = buildChoiceOptions(m, 'en', config)
    expect(errors).toEqual([])
    expect(codes(warnings)).toContain('RC-11')
  })

  test('a record with exactly three wrong options after merging uses all three', () => {
    const m = fixtureMovie('home-alone-1990')
    const { options } = buildChoiceOptions(m, 'en', config)
    expect(options).toHaveLength(3)
    const choices = pickChoices(m, 'en', options, config, createRng(1))
    expect(choices.filter((c) => !c.correct).map((c) => c.text).sort()).toEqual(
      options.map((o) => o.text).sort(),
    )
  })
})

describe('pickChoices (research R5 steps 6-7, data-model Choice)', () => {
  const build = (m: MovieRecord, start: 'en' | 'es', seed: number) =>
    pickChoices(m, start, buildChoiceOptions(m, start, config).options, config, createRng(seed))

  test('returns perQuestion choices with exactly one correct', () => {
    const choices = build(fixtureMovie('die-hard-1988'), 'en', 5)
    expect(choices).toHaveLength(config.choices.perQuestion)
    expect(choices.filter((c) => c.correct)).toHaveLength(1)
    expect(choices.find((c) => c.correct)?.text).toBe('Duro de matar')
  })

  test('the correct choice has no types; wrong choices have at least one', () => {
    for (const c of build(fixtureMovie('die-hard-1988'), 'es', 9)) {
      if (c.correct) expect(c.types).toEqual([])
      else expect(c.types.length).toBeGreaterThan(0)
    }
  })

  test('Eternal Sunshine always includes the pinned literal and invented choices', () => {
    const m = fixtureMovie('eternal-sunshine-of-the-spotless-mind-2004')
    for (let seed = 1; seed <= 25; seed++) {
      for (const start of ['en', 'es'] as const) {
        const types = build(m, start, seed).flatMap((c) => c.types)
        expect(types).toContain('literal')
        expect(types).toContain('invented')
      }
    }
  })

  test('lang tags follow data-model Choice.lang', () => {
    const en = build(fixtureMovie('home-alone-1990'), 'en', 2)
    for (const c of en) {
      expect(c.lang).toBe(c.types.includes('spain') ? 'es-ES' : 'es-MX')
    }
    expect(en.find((c) => c.text === 'Solo en casa')?.lang).toBe('es-ES')
    for (const c of build(fixtureMovie('die-hard-1988'), 'es', 2)) {
      expect(c.lang).toBe('en-US')
    }
  })

  test('order is deterministic for a fixed seed and varies across seeds', () => {
    const m = fixtureMovie('the-shawshank-redemption-1994')
    expect(build(m, 'en', 11)).toEqual(build(m, 'en', 11))
    const orders = new Set(Array.from({ length: 20 }, (_, s) => build(m, 'en', s).map((c) => c.text).join('|')))
    expect(orders.size).toBeGreaterThan(1)
  })
})
