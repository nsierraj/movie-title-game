// Badge rules (specs/002-progression-survival/contracts/config-schema.md "Badges").
import type { BadgeDef, Choice, GameConfig, RoundMode, StartLanguage } from './types.ts'

/** Modes with a personal best. */
type Mode = Exclude<RoundMode, 'daily'>

/** A device's totals before or after a round. */
export type Snapshot = {
  roundsFinished: number
  spainRejected: number
  literalPicked: number
  langs: readonly StartLanguage[]
  /** Day of the last finished round, `YYYY-MM-DD`. */
  lastDay: string | null
  best: Record<Mode, number | null>
  moviesCorrect: ReadonlySet<string>
  /** Finished Classic rounds per day. Only the round's own day is needed. */
  classicByDay: Readonly<Record<string, number>>
  /** Daily challenges completed in a row. */
  dailyStreak: number
}

export type FinishedRound = {
  mode: RoundMode
  lang: StartLanguage
  score: number
  /** Played with filters: never a personal best (005 FR-015). */
  filtered?: boolean
  day: string
  /** null outside Survival. */
  livesAtStart: number | null
  /** The daily only: the streak counting this one. */
  dailyStreak?: number
  /** In the order played. */
  answers: readonly {
    movieId: string
    choices: readonly Choice[]
    choice: number
    /** Positions a hint removed; absent without one (011 FR-008). */
    removed?: readonly number[]
  }[]
}

type Answer = FinishedRound['answers'][number]
const picked = (a: Answer) => a.choices[a.choice]
const isRight = (a: Answer) => picked(a).correct
const isClean = (a: Answer) => isRight(a) && !a.removed

/** The totals once a finished round is added. */
export function addRound(before: Snapshot, r: FinishedRound): Snapshot {
  const rejectedSpain = (a: Answer) => a.choices.some((c, i) => c.types.includes('spain') && !a.removed?.includes(i)) && !picked(a).types.includes('spain')
  const best = { ...before.best }
  if (r.mode !== 'daily' && !r.filtered) best[r.mode] = Math.max(best[r.mode] ?? r.score, r.score)
  return {
    roundsFinished: before.roundsFinished + 1,
    spainRejected: before.spainRejected + r.answers.filter(rejectedSpain).length,
    literalPicked: before.literalPicked + r.answers.filter((a) => picked(a).types.includes('literal')).length,
    langs: [...new Set([...before.langs, r.lang])].sort(),
    lastDay: r.day,
    best,
    moviesCorrect: new Set([...before.moviesCorrect, ...r.answers.filter(isRight).map((a) => a.movieId)]),
    classicByDay:
      r.mode === 'classic' ? { ...before.classicByDay, [r.day]: (before.classicByDay[r.day] ?? 0) + 1 } : before.classicByDay,
    dailyStreak: r.dailyStreak ?? before.dailyStreak,
  }
}

/** Whole calendar days from day `a` to day `b` (both `YYYY-MM-DD`). */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** The longest run of right answers given with one life left. */
function lastLifeStreak(r: FinishedRound): number {
  let lives = r.livesAtStart ?? 0
  let streak = 0
  let longest = 0
  for (const a of r.answers) {
    if (!isRight(a)) {
      lives--
      streak = 0
    } else if (lives === 1) longest = Math.max(longest, ++streak)
  }
  return longest
}

function meets(badge: BadgeDef, before: Snapshot, r: FinishedRound, after: Snapshot): boolean {
  const n = badge.n ?? 0
  const survival = r.mode === 'survival'
  const classic = r.mode === 'classic'
  switch (badge.rule) {
    case 'roundsFinished':
      return after.roundsFinished >= n
    case 'perfectClassic':
      return classic && r.answers.every(isClean)
    case 'zeroClassic':
      return classic && !r.answers.some(isRight)
    case 'bothLanguages':
      return after.langs.includes('en') && after.langs.includes('es')
    case 'survivalCorrect':
      return survival && r.answers.filter(isRight).length >= n
    case 'survivalFlawlessStart':
      return survival && r.answers.length >= n && r.answers.slice(0, n).every(isClean)
    case 'lastLifeStreak':
      return survival && lastLifeStreak(r) >= n
    case 'spainRejected':
      return after.spainRejected >= n
    case 'literalPicked':
      return after.literalPicked >= n
    case 'distinctMoviesCorrect':
      return after.moviesCorrect.size >= n
    case 'classicRoundsOneDay':
      return classic && (after.classicByDay[r.day] ?? 0) >= n
    case 'beatPersonalBest': {
      const best = r.mode === 'daily' || r.filtered ? null : before.best[r.mode]
      return best !== null && r.score > best
    }
    case 'returnAfterDays':
      return before.lastDay !== null && daysBetween(before.lastDay, r.day) >= n
    case 'dailyStreak':
      return r.mode === 'daily' && after.dailyStreak >= n
    case 'boardFirst':
      return false // awarded when a leaderboard closes (server/routes/board.ts)
    case 'reportConfirmed':
      return false // the owner's confirm script awards it
  }
}

/**
 * The badges whose condition a finished round meets, in config order. Ones the device already has
 * can be among them: the award's primary key keeps each to one per device.
 */
export function badgesEarned(before: Snapshot, round: FinishedRound, after: Snapshot, config: Pick<GameConfig, 'badges'>): string[] {
  return config.badges.filter((b) => meets(b, before, round, after)).map((b) => b.id)
}

/** How far a device is toward a badge that counts a running total or streak; undefined for the others. */
export function badgeProgress(badge: BadgeDef, s: Snapshot): { n: number; of: number } | undefined {
  const of = badge.n ?? 0
  if (of <= 1) return undefined
  const count = {
    roundsFinished: s.roundsFinished,
    spainRejected: s.spainRejected,
    literalPicked: s.literalPicked,
    distinctMoviesCorrect: s.moviesCorrect.size,
    dailyStreak: s.dailyStreak,
  }[badge.rule as string]
  return count === undefined ? undefined : { n: Math.min(count, of), of }
}
