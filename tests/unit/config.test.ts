// Config v2 rules (contracts/config-schema.md "Rules") and the published maximums (Principle V).
import { describe, expect, test } from 'vitest'
import { checkConfigRules, PUBLISHED_MAX } from '../../src/catalog/config-rules.ts'
import { GameConfigSchema } from '../../src/catalog/schema.ts'
import { perfectScore } from '../../src/game/scoring.ts'
import { loadConfig } from './helpers.ts'

const config = () => structuredClone(loadConfig())

describe('the real config/game.yaml', () => {
  test('passes the schema and every rule', () => {
    expect(GameConfigSchema.safeParse(config()).success).toBe(true)
    expect(checkConfigRules(config())).toEqual([])
  })

  test('a perfect Classic round scores 2,825 and a perfect daily 950 (PRD section 5)', () => {
    const cfg = config()
    expect(perfectScore(cfg.classic.mix, cfg)).toBe(PUBLISHED_MAX.classic)
    expect(perfectScore(cfg.daily.mix, cfg)).toBe(PUBLISHED_MAX.daily)
    // Fixed regression numbers, not derived: changing them means updating the PRD too.
    expect(PUBLISHED_MAX).toEqual({ classic: 2825, daily: 950 })
  })

  test('every level has a name in both languages', () => {
    for (const name of config().levels.names) {
      expect(name.en.trim()).not.toBe('')
      expect(name.es.trim()).not.toBe('')
    }
  })
})

describe('each rule catches a broken config', () => {
  const broken = (edit: (c: ReturnType<typeof config>) => void) => {
    const c = config()
    edit(c)
    return checkConfigRules(c)
  }

  test('combo must start at 1, be sorted, and never lower the multiplier', () => {
    expect(broken((c) => (c.combo[0].from = 2))).not.toEqual([])
    expect(broken((c) => c.combo.reverse())).not.toEqual([])
    expect(broken((c) => (c.combo[2].x = 1.2))).not.toEqual([])
  })

  test('a change that moves the 2,825 or 950 total fails', () => {
    expect(broken((c) => (c.combo[3].x = 4)).join(' ')).toContain('2825')
    expect(broken((c) => (c.scoring.points.hard = 250)).join(' ')).toMatch(/2825|950/)
  })

  test('survival sequence: positive counts, null only on the last entry, at least 1 life', () => {
    expect(broken((c) => (c.survival.sequence[0].count = 0))).not.toEqual([])
    expect(broken((c) => (c.survival.sequence[2].count = 5))).not.toEqual([])
    expect(broken((c) => (c.survival.sequence[1].count = null))).not.toEqual([])
    expect(broken((c) => (c.survival.lives = 0))).not.toEqual([])
  })

  test('filters: enough movies for a round, and no repeated decade', () => {
    expect(broken((c) => (c.filters.minMovies = 9))).not.toEqual([])
    expect(broken((c) => c.filters.decades.push(c.filters.decades[0]))).not.toEqual([])
  })

  test('nickname lengths are in order', () => {
    expect(broken((c) => (c.nickname.minLength = 16))).not.toEqual([])
  })

  test('badge ids are unique, and n is present exactly when the rule takes one', () => {
    expect(broken((c) => c.badges.push({ ...c.badges[0] }))).not.toEqual([])
    expect(broken((c) => delete c.badges.find((b) => b.rule === 'spainRejected')!.n)).not.toEqual([])
    expect(broken((c) => (c.badges.find((b) => b.rule === 'perfectClassic')!.n = 3))).not.toEqual([])
  })

  test('a level name may not be empty', () => {
    expect(broken((c) => (c.levels.names[1].es = ' '))).not.toEqual([])
  })

  test('the daily mix totals 5, and the release minimums cover it', () => {
    expect(broken((c) => (c.daily.mix.easy = 3)).join(' ')).toContain('daily.mix totals 6')
    expect(broken((c) => (c.release.minPerDifficulty.medium = 1)).join(' ')).toContain('daily.mix.medium')
  })

  test('release minimums cover the Classic mix', () => {
    expect(broken((c) => (c.release.minPerDifficulty.hard = 1))).not.toEqual([])
  })
})
