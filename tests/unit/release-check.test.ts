import { describe, expect, test } from 'vitest'
import { formatIssue, runReleaseCheck, type LocaleKeys } from '../../src/catalog/release-check.ts'
import { en } from '../../src/i18n/en.ts'
import { es } from '../../src/i18n/es.ts'
import type { IssueCode, MovieRecord } from '../../src/game/types.ts'
import { loadConfig, loadFixtureCatalog, readRepoFile } from './helpers.ts'

const localeKeys: LocaleKeys = { en: Object.keys(en), es: Object.keys(es) }
const good = () => structuredClone(loadFixtureCatalog())
/** The real config, with minimums the 15-movie fixture meets (the real ones need 40 movies). */
const config = () => {
  const cfg = structuredClone(loadConfig())
  cfg.release.minPerDifficulty = { easy: 4, medium: 4, hard: 2 }
  cfg.filters.decades = [{ id: '1990s' }] // any year
  return cfg
}
const byId = (records: MovieRecord[], id: string) => records.find((r) => r.id === id)!
const codes = (r: ReturnType<typeof runReleaseCheck>) => [...r.errors, ...r.warnings].map((i) => i.code)

describe('runReleaseCheck on the good fixture', () => {
  const result = runReleaseCheck(good(), config(), localeKeys)

  test('passes with no errors and outputs only approved records (FR-013)', () => {
    expect(result.errors).toEqual([])
    expect(result.playable).not.toBeNull()
    const approved = new Set(good().filter((r) => r.status === 'approved').map((r) => r.id))
    expect(result.playable!.map((m) => m.id).sort()).toEqual([...approved].sort())
  })

  test('projects to PlayableMovie: no status, sources or notes', () => {
    for (const m of result.playable!) {
      expect(Object.keys(m).sort()).toEqual(
        ['alsoValid', 'difficulty', 'genre', 'id', 'pinned', 'rating', 'startEn', 'startEs', 'titles', 'year'].sort(),
      )
    }
  })

  test('only RC-11 warnings, nothing else', () => {
    for (const code of codes(result)) expect(code).toBe('RC-11')
  })

  test('summary line matches the contract format', () => {
    expect(result.summary).toBe(`✔ 15 approved (6 easy, 5 medium, 4 hard) · 0 errors · ${result.warnings.length} warnings`)
  })

  test('the generated catalog holds only approved ids (FR-013)', () => {
    const generated = JSON.parse(readRepoFile('src/generated/catalog.json')) as { id: string }[]
    const approved = new Set(good().filter((r) => r.status === 'approved').map((r) => r.id))
    for (const { id } of generated) expect(approved.has(id), id).toBe(true)
  })
})

describe('RC-13, the decade filters', () => {
  const run = (decades: { id: string; from?: number; to?: number }[], fixture = false) => {
    const cfg = config()
    cfg.filters.decades = decades
    return runReleaseCheck(good(), cfg, localeKeys, { fixture })
  }
  test('a movie in no group, or in two, fails', () => {
    expect(run([{ id: '1990s', to: 2010 }]).errors.map((e) => e.code)).toEqual(['RC-13'])
    expect(run([{ id: '1990s' }, { id: '2000s', from: 2012 }], true).errors.map((e) => e.code)).toEqual(['RC-13'])
  })
  test('a group with too few movies fails, except in a fixture build', () => {
    const groups = [{ id: '1990s', to: 2011 }, { id: '2010s', from: 2012 }]
    expect(run(groups).errors.map((e) => e.message)).toEqual(['decade 2010s: 1 approved, 10 required'])
    expect(run(groups, true).errors).toEqual([])
  })
})

describe('each rule fires on a minimal bad input', () => {
  const expectError = (records: unknown, cfg: unknown, code: IssueCode, keys = localeKeys) => {
    const r = runReleaseCheck(records, cfg, keys)
    expect(r.errors.map((e) => e.code)).toContain(code)
    expect(r.playable).toBeNull()
    expect(r.summary.startsWith('✘')).toBe(true)
    return r
  }

  test('RC-01 schema: a record missing a field, or a bad config', () => {
    const records = good() as Partial<MovieRecord>[]
    delete records[0].year
    expectError(records, config(), 'RC-01')
    const cfg = config()
    cfg.classic.mix.easy = 9
    expectError(good(), cfg, 'RC-01')
  })

  test('RC-02 checks each difficulty against release.minPerDifficulty (step 2)', () => {
    const cfg = config()
    cfg.release.minPerDifficulty.hard = 9 // the fixture has 4 hard
    const r = expectError(good(), cfg, 'RC-02')
    expect(r.errors.map(formatIssue)).toContain('ERROR RC-02 hard: 4 approved, 9 required (short 5)')
    cfg.release.minPerDifficulty.hard = 4
    expect(runReleaseCheck(good(), cfg, localeKeys).errors).toEqual([])
  })

  test('the fixture option downgrades only RC-02, labeled fixture only', () => {
    const cfg = config()
    cfg.release.minPerDifficulty = { easy: 12, medium: 14, hard: 14 }
    const r = runReleaseCheck(good(), cfg, localeKeys, { fixture: true })
    expect(r.errors).toEqual([])
    expect(r.playable).not.toBeNull()
    const rc02 = r.warnings.filter((w) => w.code === 'RC-02')
    expect(rc02.map(formatIssue)).toContain('WARN  RC-02 (fixture only) medium: 5 approved, 14 required (short 9)')
    // Any other error still fails with the fixture option.
    const records = good()
    byId(records, 'die-hard-1988').startEn.invented = 'Duro de matar'
    expect(runReleaseCheck(records, cfg, localeKeys, { fixture: true }).errors.map((e) => e.code)).toEqual(['RC-04'])
  })

  test('RC-03 needs 2 sources only for approved records', () => {
    const records = good()
    byId(records, 'die-hard-1988').sources.splice(1)
    expectError(records, config(), 'RC-03')
    // brokeback-mountain-2005 is a draft with 1 source: no RC-03.
    expect(codes(runReleaseCheck(good(), config(), localeKeys))).not.toContain('RC-03')
  })

  test('RC-04 a wrong choice equals the correct answer', () => {
    const records = good()
    byId(records, 'die-hard-1988').startEn.invented = 'Duro de matar'
    expectError(records, config(), 'RC-04')
  })

  test('RC-05 a wrong choice matches alsoValid', () => {
    const records = good()
    byId(records, 'home-alone-1990').startEs.invented = 'Alone at Home'
    const r = expectError(records, config(), 'RC-05')
    expect(r.errors.map(formatIssue)).toContain(
      'ERROR RC-05 home-alone-1990 [start=es] wrong choice "Alone at Home" matches alsoValid',
    )
  })

  test('RC-06 a Spain option when Spain kept the original title', () => {
    const records = good()
    byId(records, 'pulp-fiction-1994').startEn.spain = 'Ficción pulposa'
    expectError(records, config(), 'RC-06')
  })

  test('RC-07 fewer than 3 wrong choices', () => {
    const records = good()
    const m = byId(records, 'die-hard-1988')
    m.startEs.similar = null
    m.startEs.literal = null
    expectError(records, config(), 'RC-07')
  })

  test('RC-08 a pinned type with no option', () => {
    const records = good()
    byId(records, 'eternal-sunshine-of-the-spotless-mind-2004').startEs.invented = null
    expectError(records, config(), 'RC-08')
  })

  test('RC-09 genre key missing from a locale file', () => {
    expectError(good(), config(), 'RC-09', { en: localeKeys.en, es: localeKeys.es.filter((k) => k !== 'genre.western') })
  })

  test('RC-10 no longer exists; RC-02 covers a short difficulty (step 2)', () => {
    const records = good()
    for (const id of ['the-searchers-1956', 'high-noon-1952', 'north-by-northwest-1959']) byId(records, id).status = 'draft'
    const r = runReleaseCheck(records, config(), localeKeys)
    expect(codes(r)).not.toContain('RC-10')
    expect(r.errors.map((e) => e.code)).toContain('RC-02')
  })

  test('RC-12 fails a config that moves the 2,825 total', () => {
    const cfg = config()
    cfg.combo[3].x = 4
    const r = expectError(good(), cfg, 'RC-12')
    expect(r.errors.map((e) => e.message).join(' ')).toContain('2825')
  })

  test('RC-12 fails when a badge has no locale strings', () => {
    expectError(good(), config(), 'RC-12', {
      en: localeKeys.en.filter((k) => k !== 'badge.marathon.name'),
      es: localeKeys.es,
    })
  })

  test('RC-11 warns on a lopsided answer length, and stays silent on a balanced one', () => {
    const quiet = runReleaseCheck(good(), config(), localeKeys)
    const dieHardEn = (r: typeof quiet) => r.warnings.filter((w) => w.id === 'die-hard-1988' && w.start === 'en')
    expect(dieHardEn(quiet)).toEqual([])
    const records = good()
    const m = byId(records, 'die-hard-1988')
    m.startEn.similar = 'Una película de acción muy larga con muchísimas palabras de más'
    m.startEn.literal = 'Otra opción equivocada igual de larga que la anterior, o casi'
    m.startEn.spain = 'Jungla de cristal: el título de España, alargado a propósito'
    m.startEn.invented = 'Un título inventado larguísimo que nadie recordaría jamás'
    expect(dieHardEn(runReleaseCheck(records, config(), localeKeys)).map((w) => w.code)).toEqual(['RC-11'])
  })
})

describe('message format', () => {
  test('warnings pad the level to the error width', () => {
    expect(
      formatIssue({
        level: 'warning',
        code: 'RC-11',
        id: 'eternal-sunshine-of-the-spotless-mind-2004',
        start: 'en',
        message: 'correct answer 2.1× avg length',
      }),
    ).toBe('WARN  RC-11 eternal-sunshine-of-the-spotless-mind-2004 [start=en] correct answer 2.1× avg length')
  })

  test('catalog-wide issues have no id or start', () => {
    expect(formatIssue({ level: 'error', code: 'RC-02', message: 'hard: 9 approved, 14 required (short 5)' })).toBe(
      'ERROR RC-02 hard: 9 approved, 14 required (short 5)',
    )
  })
})
