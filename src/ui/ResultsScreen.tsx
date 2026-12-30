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
import { isNewRecord, isPerfect, isSpecial, isStreakMilestone } from './moments.ts'
import { Palomitas, Popcorn } from './Palomitas.tsx'
import { ShareButton } from './ShareButton.tsx'
import { SoundButton, type SoundSetting } from './SoundButton.tsx'
import { useCount } from './useCount.ts'

type Props = {
  language: StartLanguage
  results: Results
  /** Shown for the first time: the points count up, and a special moment gets its popcorn. */
  fresh: boolean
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
export function ResultsScreen({ language, results, fresh, onPlayAgain, onChange, onProgress, player, onJoin, onBoard, sound }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { level, personalBest, daily } = results
  const special = isSpecial(results)
  const score = useCount(results.score, fresh ? 0 : results.score)

  useEffect(() => {
    heading.current?.focus()
  }, [results.roundId])

  return (
    <main class="screen" data-testid="results">
      {fresh && special && <Popcorn />}
      <SoundButton language={language} sound={sound} />
      <section class="results" aria-labelledby="results-heading">
        <div class="with-palomitas">
          <Palomitas mood={special ? 'party' : 'hello'} />
          <h1
            id="results-heading"
            class="score"
            tabIndex={-1}
            ref={heading}
            // Read out at once, not while it counts.
            aria-label={format(language, 'results.points', { n: results.score })}
            data-testid="score"
          >
            {format(language, 'results.points', { n: score })}
          </h1>
        </div>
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
        {isPerfect(results) && (
          <p class="highlight" data-testid="results-perfect">
            {t(language, 'results.perfect')}
          </p>
        )}
        <p data-testid="results-xp">{format(language, 'results.xp', { n: results.xp })}</p>
        <LevelProgress level={level} language={language} />
        {results.levelUp && (
          <p class="highlight" data-testid="results-level-up">
            {format(language, 'results.levelUp', { name: levelLabel(level.level, language) })}
          </p>
        )}
        {personalBest && (
          <p data-testid="results-best" class={isNewRecord(results) ? 'highlight' : undefined}>
            {isNewRecord(results)
              ? t(language, 'results.newBest')
              : format(language, 'results.best', { n: personalBest.previous ?? results.score })}
          </p>
        )}
        {results.filtered && <p data-testid="results-filtered">{t(language, 'results.filtered')}</p>}
        {daily && (
          <p data-testid="results-streak" class={isStreakMilestone(results) ? 'highlight' : undefined}>
            {isStreakMilestone(results) ? format(language, 'results.milestone', { n: daily.streak }) : streakText(language, daily.streak)}
          </p>
        )}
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
