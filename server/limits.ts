// D1's free plan refuses every query once a daily row limit is passed, until 00:00 UTC.
// Messages from https://developers.cloudflare.com/d1/observability/debug-d1/ ("Error list").
const DAILY_LIMIT = /exceeded D1's free tier daily row (read|write) limit/i

export function isDailyLimit(message: string): boolean {
  return DAILY_LIMIT.test(message)
}
