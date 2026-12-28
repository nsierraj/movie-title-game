// XP, levels and personal bests (specs/002-progression-survival/data-model.md "Derived values").
import type { GameConfig, StartLanguage } from './types.ts'

/** contracts/api.md LevelView. */
export type LevelView = { level: number; xp: number; xpIntoLevel: number; xpForNext: number }

type LevelConfig = Pick<GameConfig, 'levels'>

export function xpFor(score: number, config: Pick<GameConfig, 'xp'>): number {
  return Math.floor(score / config.xp.scoreDivisor)
}

/** Leaving level n costs costBase × n XP. Levels keep counting past the named ones. */
export function levelFor(xp: number, config: LevelConfig): LevelView {
  const base = config.levels.costBase
  let level = 1
  let spent = 0
  while (xp - spent >= base * level) {
    spent += base * level
    level++
  }
  return { level, xp, xpIntoLevel: xp - spent, xpForNext: base * level }
}

/** A level's name; levels past the list reuse the last name. */
export function levelName(level: number, lang: StartLanguage, config: LevelConfig): string {
  const names = config.levels.names
  return names[Math.min(level, names.length) - 1][lang]
}

/** The first round always sets the best; after that only a higher score does. */
export function isNewBest(previous: number | null, score: number): boolean {
  return previous === null || score > previous
}
