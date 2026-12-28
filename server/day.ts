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
