import type { Hud } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format } from '../i18n/index.ts'
import { comboX, config } from './config.ts'
import { useCount } from './useCount.ts'

type Props = { language: StartLanguage; idx: number; total: number | null; hud: Hud; /** The question on show is answered. */ answered: boolean }

/** contracts/ui-screens.md "Question screen" status bar: progress, score, combo above ×1, Survival lives. */
export function StatusBar({ language, idx, total, hud, answered }: Props) {
  const x = comboX(hud.combo)
  const score = useCount(hud.score)
  return (
    <p class="status-bar" data-testid="status-bar">
      {total !== null && (
        // The number beside it says the same in words.
        <span class="round-bar" aria-hidden="true" data-testid="round-bar">
          <span style={{ width: `${(100 * (idx + (answered ? 1 : 0))) / total}%` }} />
        </span>
      )}
      <span class="progress" data-testid="progress">
        {total === null
          ? format(language, 'question.progressSurvival', { n: idx + 1 })
          : format(language, 'question.progress', { n: idx + 1, total })}
      </span>
      <span data-testid="hud-score">{format(language, 'hud.score', { n: score })}</span>
      {x > 1 && <span data-testid="hud-combo">{format(language, 'hud.combo', { x })}</span>}
      {hud.lives !== null && (
        <span data-testid="hud-lives">
          <span class="visually-hidden">{format(language, 'hud.lives', { n: hud.lives, total: config.survival.lives })} </span>
          <span class="hearts" aria-hidden="true" data-testid="hud-hearts">
            {format(language, 'hud.livesSymbols', { hearts: '♥'.repeat(hud.lives) })}
          </span>
          <span class="hearts lost" aria-hidden="true">
            {'♡'.repeat(Math.max(0, config.survival.lives - hud.lives))}
          </span>
        </span>
      )}
    </p>
  )
}
