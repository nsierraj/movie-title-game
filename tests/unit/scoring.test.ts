// pointsFor and nextCombo (data-model.md "Derived values"; spec FR-005). Values come from config.
import { describe, expect, test } from 'vitest'
import { multiplier, nextCombo, pointsFor } from '../../src/game/scoring.ts'
import { DIFFICULTIES } from '../../src/game/types.ts'
import { loadConfig } from './helpers.ts'

const cfg = loadConfig()
// The expected multiplier, read straight from the config table.
const expectedX = (inARow: number) => cfg.combo.filter((r) => r.from <= inARow).at(-1)!.x

describe('combo multiplier', () => {
  test.each([1, 2, 3, 5, 6, 8, 9, 12])('%i right in a row uses the config row', (n) => {
    expect(multiplier(n, cfg.combo)).toBe(expectedX(n))
  })

  test('the PRD table: x1, x1.5, x2, x3', () => {
    expect([1, 2, 3, 5, 6, 8, 9, 12].map((n) => multiplier(n, cfg.combo))).toEqual([1, 1, 1.5, 1.5, 2, 2, 3, 3])
  })
})

describe('pointsFor', () => {
  test.each(DIFFICULTIES)('%s scales by the multiplier', (d) => {
    for (const n of [1, 3, 6, 9]) {
      expect(pointsFor(d, n, cfg)).toBe(Math.round(cfg.scoring.points[d] * expectedX(n)))
    }
  })

  test('is always a whole number', () => {
    for (const d of DIFFICULTIES) for (let n = 1; n <= 15; n++) expect(Number.isInteger(pointsFor(d, n, cfg))).toBe(true)
  })

  test('a wrong answer scores 0 (comboAfter 0)', () => {
    for (const d of DIFFICULTIES) expect(pointsFor(d, 0, cfg)).toBe(0)
  })
})

describe('nextCombo', () => {
  test('a right answer adds one; a wrong one resets to 0', () => {
    expect(nextCombo(0, true)).toBe(1)
    expect(nextCombo(4, true)).toBe(5)
    expect(nextCombo(4, false)).toBe(0)
  })
})

test('a hint halves the points after the combo, in whole numbers; the config matches the strings that say "half"', () => {
  expect(cfg.hints.pointsFactor).toBe(0.5)
  expect(pointsFor('easy', 1, cfg, 0.5)).toBe(Math.round(cfg.scoring.points.easy / 2))
  expect(pointsFor('medium', 3, cfg, 0.5)).toBe(Math.round((cfg.scoring.points.medium * expectedX(3)) / 2))
  expect(pointsFor('hard', 0, cfg, 0.5)).toBe(0)
})
