import { useEffect, useRef } from 'preact/hooks'
import type { Player, Results } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, t, type MessageKey } from '../i18n/index.ts'
import { BoardNote } from './BoardNote.tsx'
import { Badge } from './Badge.tsx'
import { levelLabel } from './config.ts'
import { Marks, streakText } from './daily.tsx'
import { LevelProgress } from './LevelProgress.tsx'
import { MissedTitles } from './MissedTitles.tsx'
import { ShareButton } from './ShareButton.tsx'
import { SoundButton, type SoundSetting } from './SoundButton.tsx'

type Props = {
  language: StartLanguage
  results: Results
  onPlayAgain: () => void
  onChange: () => void
  onProgress: () => void
  /** null until the session call returns. */
  player: Player | null
  onJoin: (name: string) => Promise<MessageKey | null>
  onBoard: () => void
  sound: SoundSetting
}

/** contracts/ui-screens.md "Results screen". */
export function ResultsScreen({ language, results, onPlayAgain, onChange, onProgress, player, onJoin, onBoard, sound }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { level, personalBest, daily } = results

  useEffect(() => {
    heading.current?.focus()
  }, [results.roundId])

  return (
    <main class="screen" data-testid="results">
      <SoundButton language={language} sound={sound} />
      <section class="results" aria-labelledby="results-heading">
        <h1 id="results-heading" class="score" tabIndex={-1} ref={heading} data-testid="score">
          {format(language, 'results.points', { n: results.score })}
        </h1>
        {results.status === 'completed' && (
          <p class="highlight" data-testid="results-completed">
            {t(language, 'results.completed')}
          </p>
        )}
        {daily ? (
          <>
            <p data-testid="results-right">
              {format(language, 'daily.right', { n: results.correct, total: daily.marks.length })}
            </p>
            <Marks language={language} marks={daily.marks} />
          </>
        ) : (
          <p data-testid="results-right">{format(language, 'results.right', { n: results.correct })}</p>
        )}
        <p data-testid="results-xp">{format(language, 'results.xp', { n: results.xp })}</p>
        <LevelProgress level={level} language={language} />
        {results.levelUp && (
          <p class="highlight" data-testid="results-level-up">
            {format(language, 'results.levelUp', { name: levelLabel(level.level, language) })}
          </p>
        )}
        {personalBest && (
          <p data-testid="results-best" class={personalBest.isNew ? 'highlight' : undefined}>
            {personalBest.isNew
              ? t(language, 'results.newBest')
              : format(language, 'results.best', { n: personalBest.previous ?? 0 })}
          </p>
        )}
        {results.filtered && <p data-testid="results-filtered">{t(language, 'results.filtered')}</p>}
        {daily && <p data-testid="results-streak">{streakText(language, daily.streak)}</p>}
        {results.newBadges.map((id) => (
          <div key={id} class="with-badge" data-testid="results-new-badge">
            <Badge id={id} earned />
            <div>
              <p class="highlight">{format(language, 'results.newBadge', { name: t(language, `badge.${id}.name` as MessageKey) })}</p>
              <p class="muted">{t(language, `badge.${id}.condition` as MessageKey)}</p>
            </div>
          </div>
        ))}
      </section>

      {daily ? (
        <ShareButton language={language} result={{ ...daily, score: results.score }} />
      ) : (
        <button class="button" type="button" onClick={onPlayAgain}>
          {t(language, 'results.playAgain')}
        </button>
      )}
      {results.mode !== 'classic' && !results.filtered && (
        <BoardNote language={language} board={results.board} player={player} onJoin={onJoin} onOpen={onBoard} />
      )}
      {results.missed.length > 0 && <MissedTitles language={language} movies={results.missed} of="round" />}
      <button class="button quiet" type="button" onClick={onChange}>
        {t(language, 'results.change')}
      </button>
      <button class="button quiet" type="button" onClick={onProgress}>
        {t(language, 'results.progress')}
      </button>
    </main>
  )
}
