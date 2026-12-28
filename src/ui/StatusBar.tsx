import type { Hud } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format } from '../i18n/index.ts'
import { comboX, config } from './config.ts'

type Props = { language: StartLanguage; idx: number; total: number | null; hud: Hud }

/** contracts/ui-screens.md "Question screen" status bar: progress, score, combo above ×1, Survival lives. */
export function StatusBar({ language, idx, total, hud }: Props) {
  const x = comboX(hud.combo)
  return (
    <p class="status-bar" data-testid="status-bar">
      <span class="progress" data-testid="progress">
        {total === null
          ? format(language, 'question.progressSurvival', { n: idx + 1 })
          : format(language, 'question.progress', { n: idx + 1, total })}
      </span>
      <span data-testid="hud-score">{format(language, 'hud.score', { n: hud.score })}</span>
      {x > 1 && <span data-testid="hud-combo">{format(language, 'hud.combo', { x })}</span>}
      {hud.lives !== null && (
        <span data-testid="hud-lives">
          {format(language, 'hud.lives', { n: hud.lives, total: config.survival.lives })}{' '}
          <span class="hearts" aria-hidden="true" data-testid="hud-hearts">
            {format(language, 'hud.livesSymbols', { hearts: '♥'.repeat(hud.lives) })}
          </span>
        </span>
      )}
    </p>
  )
}
