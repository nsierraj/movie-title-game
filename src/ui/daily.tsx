// Pieces the daily shows in more than one place (specs/003-daily-challenge/contracts/ui-screens.md).
import type { StartLanguage } from '../game/types.ts'
import { format, langTag, t } from '../i18n/index.ts'
import { marksRow } from './share.ts'

export function streakText(language: StartLanguage, days: number): string {
  return days === 1 ? t(language, 'daily.streakOne') : format(language, 'daily.streak', { n: days })
}

/** A challenge date such as "Dec 28". The date has no time zone, so none may shift it. */
export function shortDate(language: StartLanguage, date: string): string {
  return new Intl.DateTimeFormat(langTag(language), { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date))
}

/** Right and wrong per question: two different symbols, read out as words. */
export function Marks({ language, marks }: { language: StartLanguage; marks: readonly boolean[] }) {
  const words = marks.map((ok) => t(language, ok ? 'daily.markRight' : 'daily.markWrong')).join(', ')
  return (
    <p class="marks" role="img" aria-label={format(language, 'daily.marksLabel', { marks: words })} data-testid="marks">
      {marksRow(marks)}
    </p>
  )
}
