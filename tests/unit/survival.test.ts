// Survival dealing (spec FR-011, FR-012; expected values come from config/game.yaml).
import { describe, expect, test } from 'vitest'
import { createRng } from '../../src/game/random.ts'
import { difficultyAt, nextMovie } from '../../src/game/survival.ts'
import type { Difficulty, PlayableMovie } from '../../src/game/types.ts'
import { loadConfig, loadFixtureCatalog } from './helpers.ts'

const config = loadConfig()
const approved: PlayableMovie[] = loadFixtureCatalog().filter((m) => m.status === 'approved')
const of = (d: Difficulty) => approved.filter((m) => m.difficulty === d)
const idsOf = (movies: PlayableMovie[]) => new Set(movies.map((m) => m.id))

describe('difficultyAt', () => {
  test('follows survival.sequence, and the last entry repeats', () => {
    let position = 0
    for (const step of config.survival.sequence) {
      const count = step.count ?? 50
      for (let i = 0; i < count; i++) expect(difficultyAt(position + i, config), `position ${position + i}`).toBe(step.difficulty)
      position += count
    }
  })

  test('a counted last entry repeats too', () => {
    const short = { survival: { lives: 3, sequence: [{ difficulty: 'easy', count: 1 }, { difficulty: 'medium', count: 1 }] } } as const
    expect([0, 1, 2, 9].map((p) => difficultyAt(p, short as never))).toEqual(['easy', 'medium', 'medium', 'medium'])
  })
})

describe('nextMovie', () => {
  test('a run never repeats a movie, uses the whole catalog, then returns null', () => {
    for (let seed = 0; seed < 20; seed++) {
      const rng = createRng(seed)
      const used = new Set<string>()
      for (let p = 0; p < approved.length; p++) {
        const m = nextMovie(approved, used, p, config, {}, rng)
        expect(m).not.toBeNull()
        expect(used.has(m!.id)).toBe(false)
        used.add(m!.id)
      }
      expect(nextMovie(approved, used, approved.length, config, {}, rng)).toBeNull()
    }
  })

  test('deals the position\'s own difficulty while any is left', () => {
    for (let seed = 0; seed < 20; seed++) expect(nextMovie(approved, new Set(), 0, config, {}, createRng(seed))!.difficulty).toBe('easy')
  })

  test('borrows in classic.borrowOrder when a difficulty runs out', () => {
    const mediumPosition = config.survival.sequence[0].count!
    const [first, second] = config.classic.borrowOrder.medium
    const used = idsOf(of('medium'))
    expect(nextMovie(approved, used, mediumPosition, config, {}, createRng(1))!.difficulty).toBe(first)
    const usedMore = new Set([...used, ...idsOf(of(first))])
    expect(nextMovie(approved, usedMore, mediumPosition, config, {}, createRng(1))!.difficulty).toBe(second)
  })

  test('prefers movies this device has not seen, then the least recent', () => {
    const easy = of('easy')
    const seenAll = Object.fromEntries(easy.map((m, i) => [m.id, new Date(Date.UTC(2026, 0, 1 + i)).toISOString()]))
    const { [easy[3].id]: _unseen, ...seenButOne } = seenAll
    for (let seed = 0; seed < 10; seed++) {
      expect(nextMovie(approved, new Set(), 0, config, seenButOne, createRng(seed))!.id).toBe(easy[3].id)
      expect(nextMovie(approved, new Set(), 0, config, seenAll, createRng(seed))!.id).toBe(easy[0].id)
    }
  })
})
