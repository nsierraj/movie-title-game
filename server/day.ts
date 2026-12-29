// The game's "day" is the US Eastern calendar date (research R9). Intl handles daylight saving.
const formatters = new Map<string, Intl.DateTimeFormat>()

/** `YYYY-MM-DD` in `timeZone` for a UTC instant. en-CA formats dates as ISO. */
export function easternDay(isoUtc: string | Date, timeZone: string): string {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    formatters.set(timeZone, f)
  }
  return f.format(typeof isoUtc === 'string' ? new Date(isoUtc) : isoUtc)
}

/** The UTC instant the day after `isoUtc`'s day begins. A search, so 23- and 25-hour days are right. */
export function nextMidnight(isoUtc: string, timeZone: string): string {
  const today = easternDay(isoUtc, timeZone)
  let low = Date.parse(isoUtc) // still today
  let high = low + 26 * 3_600_000 // always a later day
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    if (easternDay(new Date(mid), timeZone) === today) low = mid
    else high = mid
  }
  return new Date(high).toISOString()
}
