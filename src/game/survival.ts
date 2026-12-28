// Survival dealing, one question at a time (spec FR-011, FR-012).
import { orderPool, type LastShown } from './deal.ts'
import type { Rng } from './random.ts'
import type { Difficulty, GameConfig, PlayableMovie } from './types.ts'

/** The difficulty at a 0-based position in a run. The last sequence entry repeats. */
export function difficultyAt(position: number, config: Pick<GameConfig, 'survival'>): Difficulty {
  const { sequence } = config.survival
  let end = 0
  for (const step of sequence) {
    end += step.count ?? Infinity
    if (position < end) return step.difficulty
  }
  return sequence[sequence.length - 1].difficulty
}

/**
 * The movie for this position, never one already used in the run. A difficulty with no unused
 * movie borrows in classic.borrowOrder. Null when every movie has been used.
 */
export function nextMovie(
  movies: readonly PlayableMovie[],
  used: ReadonlySet<string>,
  position: number,
  config: Pick<GameConfig, 'survival' | 'classic'>,
  lastShown: LastShown,
  rng: Rng,
): PlayableMovie | null {
  const wanted = difficultyAt(position, config)
  for (const d of [wanted, ...config.classic.borrowOrder[wanted]]) {
    const pool = movies.filter((m) => m.difficulty === d && !used.has(m.id))
    if (pool.length > 0) return orderPool(pool, lastShown, rng)[0]
  }
  return null
}
