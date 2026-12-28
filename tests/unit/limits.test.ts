// The Worker maps D1's daily-limit errors to 503 daily-limit, which the browser never retries.
import { expect, test } from 'vitest'
import { isDailyLimit } from '../../server/limits.ts'

test("matches D1's documented free-plan daily limit messages", () => {
  for (const kind of ['read', 'write']) {
    const msg = `D1_ERROR: Your account has exceeded D1's free tier daily row ${kind} limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue. See https://developers.cloudflare.com/d1/platform/limits/ for more details.`
    expect(isDailyLimit(msg), kind).toBe(true)
  }
})

test('does not match other D1 errors, which stay retryable', () => {
  for (const msg of [
    'D1_ERROR: Network connection lost.',
    'D1_ERROR: D1 DB reset because its code was updated.',
    'D1_ERROR: Exceeded maximum DB size.',
    'D1_ERROR: UNIQUE constraint failed: answer.round_id, answer.idx',
    'daily_play table missing',
  ]) {
    expect(isDailyLimit(msg), msg).toBe(false)
  }
})
