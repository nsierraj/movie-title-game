// How the leaderboard writes times (specs/004-leaderboards/contracts/ui-screens.md).
import type { StartLanguage } from '../game/types.ts'
import { langTag } from '../i18n/index.ts'

/** Total answer time such as "1:05.3" or "2:01:05.3". Tenths, so a close tie explains itself. */
export function clockTime(ms: number): string {
  const tenths = Math.floor(ms / 100)
  const seconds = Math.floor(tenths / 10)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${hours > 0 ? `${hours}:${two(minutes % 60)}` : minutes}:${two(seconds % 60)}.${tenths % 10}`
}

/** When a board closes, in the player's own time zone, such as "Mon 12:00 AM". */
export function closingTime(language: StartLanguage, iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(langTag(language), { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso))
}
