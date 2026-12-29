import { useEffect, useRef, useState } from 'preact/hooks'
import type { Me, MissedMovie } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { streakText } from './daily.tsx'
import { LevelProgress } from './LevelProgress.tsx'
import { MissedTitles } from './MissedTitles.tsx'
import { RecoveryPanel, type Recovery } from './RecoveryPanel.tsx'

type Props = {
  language: StartLanguage
  /** null while it loads. */
  me: Me | null
  /** The titles this player still misses, or null if they can't be shown. */
  loadMissed: () => Promise<MissedMovie[] | null>
  hasProgress: boolean
  recovery: Recovery
  /** Opened from the start screen's "I have a code". */
  entering: boolean
  /** A code was just used. */
  recovered: boolean
  onBack: () => void
}

/** contracts/ui-screens.md "Progress screen". */
export function ProgressScreen({ language, me, loadMissed, hasProgress, recovery, entering, recovered, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [missed, setMissed] = useState<MissedMovie[] | 'loading' | 'failed'>('loading')

  async function refreshMissed() {
    setMissed('loading')
    setMissed((await loadMissed()) ?? 'failed')
  }

  useEffect(() => {
    if (!entering) heading.current?.focus() // the code form takes it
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
          <section class="results">
            <LevelProgress level={me.level} language={language} />
            <p data-testid="best-classic">{best('progress.bestClassic', me.best.classic)}</p>
            <p data-testid="best-survival">{best('progress.bestSurvival', me.best.survival)}</p>
            <p data-testid="progress-streak">{streakText(language, me.daily.streak.days)}</p>
          </section>
          <section aria-labelledby="badges-heading">
            <h2 id="badges-heading" class="badges-heading">
              {t(language, 'progress.badges')}
            </h2>
            {/* role: Safari drops list semantics when list-style is none. */}
            <ul class="badges" role="list" data-testid="badges">
              {me.badges.map((b) => (
                <li key={b.id} class={b.earned ? 'badge is-earned' : 'badge'} data-testid={`badge-${b.id}`}>
                  <p class="badge-name">{t(language, `badge.${b.id}.name` as MessageKey)}</p>
                  <p>{t(language, `badge.${b.id}.condition` as MessageKey)}</p>
                  <p class="badge-status">
                    {b.earned ? `✓ ${t(language, 'progress.earned')}` : t(language, 'progress.notEarned')}
                    {!b.earned && b.progress && ` · ${format(language, 'progress.count', b.progress)}`}
                  </p>
                </li>
              ))}
            </ul>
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
          <RecoveryPanel language={language} hasProgress={hasProgress} entering={entering} {...recovery} />
        </>
      ) : (
        <p>{t(language, 'net.loading')}</p>
      )}
      <button class="button quiet" type="button" onClick={onBack}>
        {t(language, 'progress.back')}
      </button>
    </main>
  )
}
