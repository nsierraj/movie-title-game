import { expect, test } from 'vitest'
import { clockTime, closingTime } from '../../src/ui/board.ts'

test('answer times', () => {
  expect([0, 999, 65_340, 600_000, 7_265_300].map(clockTime)).toEqual(['0:00.0', '0:00.9', '1:05.3', '10:00.0', '2:01:05.3'])
})
test('closing times name the day in both languages', () => {
  expect(closingTime('en', '2027-01-04T05:00:00Z', 'America/New_York')).toMatch(/^Mon,? 12:00\sAM$/)
  expect(closingTime('es', '2027-01-04T05:00:00Z', 'America/Chicago')).toMatch(/^dom,? 11:00\sp\.m\.$/)
})
