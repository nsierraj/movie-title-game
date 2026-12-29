// Leaderboard rules (specs/004-leaderboards/research.md R3, R4). Dates are `YYYY-MM-DD`.

export type BoardKind = 'daily' | 'survival'

export type Entry = { deviceId: string; name: string; score: number; ms: number }
export type Ranked<T extends Entry = Entry> = T & { rank: number }

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

/** The Monday of a date's week. */
export function weekOf(date: string): string {
  const sinceMonday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
  return addDays(date, -sinceMonday)
}

/** The board a date belongs to: its own daily, or its week's Survival board. */
export const periodOf = (kind: BoardKind, date: string) => (kind === 'daily' ? date : weekOf(date))
export const lastDayOf = (kind: BoardKind, period: string) => (kind === 'daily' ? period : addDays(period, 6))
export const periodBefore = (kind: BoardKind, period: string) => addDays(period, kind === 'daily' ? -1 : -7)

const byResult = (a: Entry, b: Entry) => b.score - a.score || a.ms - b.ms

/** Each player's best entry, highest score first, then shortest time. Exact ties share a rank and the next is skipped. */
export function rankEntries<T extends Entry>(entries: readonly T[]): Ranked<T>[] {
  const best = new Map<string, T>()
  for (const e of entries) {
    const seen = best.get(e.deviceId)
    if (!seen || byResult(e, seen) < 0) best.set(e.deviceId, e)
  }
  // The name only settles which of two tied rows is listed first.
  const sorted = [...best.values()].sort((a, b) => byResult(a, b) || (a.name < b.name ? -1 : 1))
  const ranked: Ranked<T>[] = []
  sorted.forEach((e, i) => {
    const above = ranked[i - 1]
    ranked.push({ ...e, rank: above && byResult(above, e) === 0 ? above.rank : i + 1 })
  })
  return ranked
}
