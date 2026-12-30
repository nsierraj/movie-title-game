// The moments worth a celebration (specs/012-redesign/design.md "Step 3").
import type { Results } from '../api/types.ts'

const STREAKS = [3, 7, 14, 30, 50, 100]

/** Every answer right. */
export const isPerfect = (r: Results): boolean => r.answered > 0 && r.correct === r.answered

/** Better than an earlier score: a first round has none to beat. */
export const isNewRecord = (r: Results): boolean => r.personalBest !== null && r.personalBest.isNew && r.personalBest.previous !== null

export const isStreakMilestone = (r: Results): boolean => r.daily !== null && STREAKS.includes(r.daily.streak)

export const isSpecial = (r: Results): boolean =>
  r.levelUp || r.newBadges.length > 0 || isPerfect(r) || isNewRecord(r) || isStreakMilestone(r)
