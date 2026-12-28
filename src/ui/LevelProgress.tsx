import type { LevelView } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format } from '../i18n/index.ts'
import { levelLabel } from './config.ts'

/** The level line and the bar to the next level (results and progress screens). */
export function LevelProgress({ level, language }: { level: LevelView; language: StartLanguage }) {
  const text = format(language, 'results.levelProgress', {
    into: level.xpIntoLevel,
    next: level.xpForNext,
    level: level.level + 1,
  })
  return (
    <>
      <p class="level-line" data-testid="level">
        {format(language, 'start.level', { n: level.level, name: levelLabel(level.level, language) })}
      </p>
      <div
        class="level-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={level.xpForNext}
        aria-valuenow={level.xpIntoLevel}
        aria-valuetext={text}
        aria-labelledby="level-progress"
      >
        <span class="level-bar-fill" style={{ width: `${Math.round((100 * level.xpIntoLevel) / level.xpForNext)}%` }} />
      </div>
      <p id="level-progress" class="muted">
        {text}
      </p>
    </>
  )
}
