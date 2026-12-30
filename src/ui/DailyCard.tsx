import type { DailyStatus } from '../api/types.ts'
import type { StartLanguage } from '../game/types.ts'
import { format, langTag, t } from '../i18n/index.ts'
import { Marks, shortDate, streakText } from './daily.tsx'
import { Palomitas } from './Palomitas.tsx'
import { ShareButton } from './ShareButton.tsx'

type Props = {
  language: StartLanguage
  /** null until the session call returns. */
  daily: DailyStatus | null
  busy: boolean
  /** Start the challenge of this date, or go on with it. */
  onPlay: (date: string) => void
}

/** Today's challenge on the start screen (specs/003-daily-challenge/contracts/ui-screens.md). */
export function DailyCard({ language, daily, busy, onPlay }: Props) {
  const button = (key: 'daily.play' | 'daily.continue' | 'daily.finish', date: string, quiet = false) => (
    <button class={quiet ? 'button quiet' : 'button'} type="button" onClick={() => onPlay(date)} aria-disabled={busy ? 'true' : 'false'}>
      {t(language, key)}
    </button>
  )
  const { status, result, streak, unfinished } = daily ?? {}

  return (
    <section class="daily" aria-labelledby="daily-heading" data-testid="daily" data-status={status}>
      <div class="daily-top">
        <div>
          <h2 id="daily-heading">{t(language, 'daily.title')}</h2>
          {!daily && <p class="muted daily-loading">{t(language, 'net.loading')}</p>}
          {(!daily || status === 'available') && (
            <p class={daily ? 'muted' : 'daily-room'}>
              {t(language, 'daily.description')} {t(language, 'daily.oneTry')}
            </p>
          )}
          {result && (
            <p>
              {format(language, 'results.points', { n: result.score })} ·{' '}
              {format(language, 'daily.right', { n: result.correct, total: result.marks.length })}
            </p>
          )}
        </div>
        <Palomitas mood="hello" dark />
      </div>
      {result && <Marks language={language} marks={result.marks} />}
      {streak && streak.days > 0 && (
        <p data-testid="daily-streak">
          <strong>{streakText(language, streak.days)}</strong>
          {!streak.doneToday && ` ${t(language, 'daily.keepStreak')}`}
        </p>
      )}
      {daily && unfinished && (
        <div class="daily-unfinished">
          <p>
            {format(language, 'daily.unfinished', { date: shortDate(language, unfinished) })} {t(language, 'daily.closesOld')}
          </p>
          {button('daily.finish', unfinished, true)}
        </div>
      )}
      {/* While it loads, the usual text and button keep their room, whatever the font, so nothing below moves. */}
      {!daily && <span class="button daily-room">{t(language, 'daily.play')}</span>}
      {daily && status === 'available' && button('daily.play', daily.date)}
      {daily && status === 'in-progress' && button('daily.continue', daily.date)}
      {daily && result && (
        <>
          <ShareButton language={language} result={{ ...result, date: daily.date }} />
          <p class="muted" data-testid="daily-next">
            {format(language, 'daily.next', {
              time: new Intl.DateTimeFormat(langTag(language), { timeStyle: 'short' }).format(new Date(daily.nextAt)),
            })}
          </p>
        </>
      )}
    </section>
  )
}
