import { useEffect, useRef, useState } from 'preact/hooks'
import type { Me, MissedMovie } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t } from '../i18n/index.ts'
import { BadgeGrid } from './BadgeGrid.tsx'
import { streakText } from './daily.tsx'
import { LevelProgress } from './LevelProgress.tsx'
import { MissedTitles } from './MissedTitles.tsx'

type Props = {
  language: StartLanguage
  /** null while it loads. */
  me: Me | null
  /** The titles this player still misses, or null if they can't be shown. */
  loadMissed: () => Promise<MissedMovie[] | null>
  /** A code was just used. */
  recovered: boolean
}

/** contracts/ui-screens.md "Progress screen". */
export function ProgressScreen({ language, me, loadMissed, recovered }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [missed, setMissed] = useState<MissedMovie[] | 'loading' | 'failed'>('loading')

  async function refreshMissed() {
    setMissed('loading')
    setMissed((await loadMissed()) ?? 'failed')
  }

  useEffect(() => {
    heading.current?.focus()
    void refreshMissed()
  }, [])

  const best = (key: 'progress.bestClassic' | 'progress.bestSurvival', n: number | null) =>
    format(language, key, { n: n ?? t(language, 'progress.noBest') })

  return (
    <main class="screen" data-testid="progress-screen">
      <h1 class="score" tabIndex={-1} ref={heading}>
        {t(language, 'progress.title')}
      </h1>
      {recovered && (
        <p class="highlight" role="status" data-testid="recovered">
          {t(language, 'recovery.done')}
        </p>
      )}
      {me ? (
        <>
          <section class="results card">
            <LevelProgress level={me.level} language={language} />
            <p data-testid="best-classic">{best('progress.bestClassic', me.best.classic)}</p>
            <p data-testid="best-survival">{best('progress.bestSurvival', me.best.survival)}</p>
            <p data-testid="progress-streak">{streakText(language, me.daily.streak.days)}</p>
          </section>
          <section aria-labelledby="badges-heading">
            <h2 id="badges-heading" class="badges-heading">
              {t(language, 'progress.badges')}
            </h2>
            <BadgeGrid language={language} badges={me.badges} />
          </section>
          <section>
            <div role="status" data-testid="missed-status">
              {missed === 'loading' && <p>{t(language, 'net.loading')}</p>}
              {missed === 'failed' && <p>{t(language, 'missed.failed')}</p>}
            </div>
            {missed === 'failed' && (
              <button class="button quiet" type="button" onClick={() => void refreshMissed()}>
                {t(language, 'board.retry')}
              </button>
            )}
            {typeof missed !== 'string' && <MissedTitles language={language} movies={missed} of="all" />}
          </section>
        </>
      ) : (
        <p>{t(language, 'net.loading')}</p>
      )}
    </main>
  )
}
