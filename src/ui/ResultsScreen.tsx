import { useEffect, useRef } from 'preact/hooks'
import type { Results } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import { levelLabel } from './config.ts'

type Props = {
  language: StartLanguage
  results: Results
  onPlayAgain: () => void
  onChange: () => void
}

/** contracts/ui-screens.md "Results screen". */
export function ResultsScreen({ language, results, onPlayAgain, onChange }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { level, personalBest } = results

  useEffect(() => {
    heading.current?.focus()
  }, [results.roundId])

  const progressText = format(language, 'results.levelProgress', {
    into: level.xpIntoLevel,
    next: level.xpForNext,
    level: level.level + 1,
  })

  return (
    <main class="screen" data-testid="results">
      <section class="results" aria-labelledby="results-heading">
        <h1 id="results-heading" class="score" tabIndex={-1} ref={heading} data-testid="score">
          {format(language, 'results.points', { n: results.score })}
        </h1>
        {results.status === 'completed' && (
          <p class="highlight" data-testid="results-completed">
            {t(language, 'results.completed')}
          </p>
        )}
        <p data-testid="results-right">{format(language, 'results.right', { n: results.correct })}</p>
        <p data-testid="results-xp">{format(language, 'results.xp', { n: results.xp })}</p>
        <p class="level-line" data-testid="results-level">
          {format(language, 'start.level', { n: level.level, name: levelLabel(level.level, language) })}
        </p>
        <div
          class="level-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={level.xpForNext}
          aria-valuenow={level.xpIntoLevel}
          aria-valuetext={progressText}
          aria-labelledby="results-level-progress"
        >
          <span class="level-bar-fill" style={{ width: `${Math.round((100 * level.xpIntoLevel) / level.xpForNext)}%` }} />
        </div>
        <p id="results-level-progress" class="muted">
          {progressText}
        </p>
        {results.levelUp && (
          <p class="highlight" data-testid="results-level-up">
            {format(language, 'results.levelUp', { name: levelLabel(level.level, language) })}
          </p>
        )}
        <p data-testid="results-best" class={personalBest.isNew ? 'highlight' : undefined}>
          {personalBest.isNew
            ? t(language, 'results.newBest')
            : format(language, 'results.best', { n: personalBest.previous ?? 0 })}
        </p>
      </section>
      <button class="button" type="button" onClick={onPlayAgain}>
        {t(language, 'results.playAgain')}
      </button>
      <button class="button quiet" type="button" onClick={onChange}>
        {t(language, 'results.change')}
      </button>
    </main>
  )
}
