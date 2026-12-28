// The browser's copy of the tunable values. config.json holds no answers (contracts/release-check.md).
import configJson from '../generated/config.json'
import { levelName } from '../game/progress.ts'
import { multiplier } from '../game/scoring.ts'
import type { GameConfig, StartLanguage } from '../game/types.ts'

export const config = configJson as unknown as GameConfig

export const comboX = (inARow: number) => multiplier(inARow, config.combo)
export const levelLabel = (level: number, lang: StartLanguage) => levelName(level, lang, config)
