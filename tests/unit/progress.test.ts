// XP, levels and personal bests (data-model.md "Derived values"; spec FR-007 to FR-009).
import { describe, expect, test } from 'vitest'
import { isNewBest, levelFor, levelName, xpFor } from '../../src/game/progress.ts'
import { loadConfig } from './helpers.ts'

const cfg = loadConfig()
const base = cfg.levels.costBase
/** Total XP needed to reach level n: costBase × (1 + 2 + … + (n − 1)). */
const totalFor = (n: number) => (base * n * (n - 1)) / 2

describe('xpFor', () => {
  test('score divided by the config divisor, rounded down', () => {
    expect(xpFor(2825, cfg)).toBe(Math.floor(2825 / cfg.xp.scoreDivisor))
    expect(xpFor(2825, cfg)).toBe(282)
    expect(xpFor(9, cfg)).toBe(0)
  })
})

describe('levelFor', () => {
  test.each([
    [0, 1],
    [totalFor(2) - 1, 1],
    [totalFor(2), 2],
    [totalFor(3) - 1, 2],
    [totalFor(3), 3],
    [totalFor(10), 10],
    [totalFor(12) + 5, 12],
  ])('%i XP is level %i', (xp, level) => {
    expect(levelFor(xp, cfg).level).toBe(level)
  })

  test('level 10 takes 4,500 XP in total (PRD section 5)', () => {
    expect(levelFor(4499, cfg).level).toBe(9)
    expect(levelFor(4500, cfg).level).toBe(10)
  })

  test('xpIntoLevel and xpForNext', () => {
    const v = levelFor(totalFor(3) + 40, cfg)
    expect(v).toEqual({ level: 3, xp: totalFor(3) + 40, xpIntoLevel: 40, xpForNext: base * 3 })
  })

  test('names: level 1 and level 10, and every level past the list reuses the last name', () => {
    expect(levelName(1, 'es', cfg)).toBe(cfg.levels.names[0].es)
    expect(levelName(10, 'en', cfg)).toBe(cfg.levels.names.at(-1)!.en)
    expect(levelName(14, 'es', cfg)).toBe(cfg.levels.names.at(-1)!.es)
  })
})

describe('isNewBest', () => {
  test('the first round sets the best; only a higher score beats it', () => {
    expect(isNewBest(null, 0)).toBe(true)
    expect(isNewBest(1000, 1001)).toBe(true)
    expect(isNewBest(1000, 1000)).toBe(false)
    expect(isNewBest(1000, 999)).toBe(false)
  })
})
