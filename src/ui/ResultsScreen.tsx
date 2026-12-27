import { useEffect, useRef } from 'preact/hooks'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'

type Props = {
  language: StartLanguage
  correct: number
  total: number
  onPlayAgain: () => void
  onChangeLanguage: () => void
}

/** contracts/ui-screens.md "Results". No points or best score (FR-012). */
export function ResultsScreen({ language, correct, total, onPlayAgain, onChangeLanguage }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  return (
    <main class="screen" data-testid="results">
      <h1 class="score" tabIndex={-1} ref={heading} data-testid="score">
        {format(language, 'results.score', { n: correct, total })}
      </h1>
      <button class="button" type="button" onClick={onPlayAgain}>
        {t(language, 'results.playAgain')}
      </button>
      <button class="button quiet" type="button" onClick={onChangeLanguage}>
        {t(language, 'results.changeLanguage')}
      </button>
    </main>
  )
}
