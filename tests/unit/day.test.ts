// US Eastern day boundaries (research R9), including both daylight saving changes.
import { describe, expect, test } from 'vitest'
import { easternDay } from '../../server/day.ts'

const tz = 'America/New_York'

describe('easternDay', () => {
  test('midnight Eastern is the boundary, not midnight UTC', () => {
    expect(easternDay('2026-07-15T03:59:59Z', tz)).toBe('2026-07-14') // 23:59:59 EDT
    expect(easternDay('2026-07-15T04:00:00Z', tz)).toBe('2026-07-15') // 00:00 EDT
    expect(easternDay('2026-01-15T04:59:59Z', tz)).toBe('2026-01-14') // 23:59:59 EST
    expect(easternDay('2026-01-15T05:00:00Z', tz)).toBe('2026-01-15')
  })

  test('the morning daylight saving starts (2026-03-08)', () => {
    expect(easternDay('2026-03-08T04:59:59Z', tz)).toBe('2026-03-07')
    expect(easternDay('2026-03-08T05:00:00Z', tz)).toBe('2026-03-08') // 00:00 EST
    expect(easternDay('2026-03-09T03:59:59Z', tz)).toBe('2026-03-08') // 23:59:59 EDT
  })

  test('the morning daylight saving ends (2026-11-01)', () => {
    expect(easternDay('2026-11-01T03:59:59Z', tz)).toBe('2026-10-31')
    expect(easternDay('2026-11-01T04:00:00Z', tz)).toBe('2026-11-01') // 00:00 EDT
    expect(easternDay('2026-11-02T04:59:59Z', tz)).toBe('2026-11-01') // 23:59:59 EST
  })
})
