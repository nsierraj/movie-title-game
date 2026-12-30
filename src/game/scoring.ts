// Points and combo (specs/002-progression-survival/data-model.md "Derived values", spec FR-005).
// Pure functions over config: the Worker scores answers, the build checks the published totals.
import { DIFFICULTIES, type ComboRow, type Difficulty, type GameConfig } from './types.ts'

/** The multiplier for `inARow` right answers: the highest row whose `from` ≤ inARow. */
export function multiplier(inARow: number, combo: readonly ComboRow[]): number {
  let x = 0
  for (const row of combo) if (row.from <= inARow) x = row.x
  return x
}

/** Points for an answer, given the combo after it (0 for a wrong answer) and what a hint leaves of them. Whole numbers only. */
export function pointsFor(difficulty: Difficulty, comboAfter: number, config: Pick<GameConfig, 'scoring' | 'combo'>, factor = 1): number {
  if (comboAfter <= 0) return 0
  return Math.round(config.scoring.points[difficulty] * multiplier(comboAfter, config.combo) * factor)
}

export function nextCombo(combo: number, correct: boolean): number {
  return correct ? combo + 1 : 0
}

/** Score of an all-right round with this mix, dealt easy to hard. */
export function perfectScore(mix: Record<Difficulty, number>, config: Pick<GameConfig, 'scoring' | 'combo'>): number {
  let combo = 0
  let total = 0
  for (const d of DIFFICULTIES) {
    for (let i = 0; i < mix[d]; i++) {
      combo = nextCombo(combo, true)
      total += pointsFor(d, combo, config)
    }
  }
  return total
}
