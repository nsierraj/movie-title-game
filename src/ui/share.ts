// The text a player shares (specs/003-daily-challenge FR-018 to FR-020). It is built from the result
// alone and never receives a movie, so it can't give one away.
import type { StartLanguage } from '../game/types.ts'
import { format, langTag, t } from '../i18n/index.ts'

export type SharedResult = { date: string; score: number; marks: readonly boolean[] }

/** ✅ and ❌ differ in shape as well as color. */
export function marksRow(marks: readonly boolean[]): string {
  return marks.map((ok) => (ok ? '✅' : '❌')).join('')
}

export function shareText(language: StartLanguage, { date, score, marks }: SharedResult, url: string): string {
  const day = new Intl.DateTimeFormat(langTag(language), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date))
  const right = marks.filter(Boolean).length
  return [
    `${t(language, 'app.title')} · ${day}`,
    `${right}/${marks.length} · ${format(language, 'results.points', { n: score })}`,
    marksRow(marks),
    url,
  ].join('\n')
}
