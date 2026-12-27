import { describe, expect, test } from 'vitest'
import { createRng, pick, shuffle } from '../../src/game/random.ts'

describe('random', () => {
  test('same seed gives the same sequence', () => {
    const a = createRng(42)
    const b = createRng(42)
    const seqA = Array.from({ length: 5 }, () => a())
    const seqB = Array.from({ length: 5 }, () => b())
    expect(seqA).toEqual(seqB)
    for (const n of seqA) {
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(1)
    }
  })

  test('different seeds give different sequences', () => {
    expect(createRng(1)()).not.toBe(createRng(2)())
  })

  test('shuffle keeps every element exactly once and does not mutate', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8]
    const copy = [...items]
    const out = shuffle(items, createRng(7))
    expect(items).toEqual(copy)
    expect([...out].sort((x, y) => x - y)).toEqual(copy)
  })

  test('pick returns n distinct items', () => {
    const out = pick(['a', 'b', 'c', 'd'], 3, createRng(3))
    expect(out).toHaveLength(3)
    expect(new Set(out).size).toBe(3)
  })
})
