// Response shapes from contracts/api.md, as the browser sees them. The browser never imports
// server code (tests/unit/imports.test.ts); server/views.ts holds the same shapes.
import type { BoardKind } from '../game/board.ts'
import type { MovieCounts } from '../game/filter.ts'
import type { LangTag, RoundMode, SourceType, StartLanguage } from '../game/types.ts'

export type Hud = { score: number; combo: number; lives: number | null }
export type Prompt = { title: string; lang: LangTag; year: number; genre: string }

export type QuestionView = {
  roundId: string
  mode: RoundMode
  idx: number
  total: number | null
  prompt: Prompt
  choicesLang: LangTag
  choices: string[]
  /** null in the daily, which has no hints. */
  hintsLeft: number | null
  /** Positions in `choices` a hint took out. */
  removed: number[]
  hud: Hud
}

export type RevealChoice = { text: string; lang: LangTag; correct: boolean; types: SourceType[] }

export type RevealView = {
  roundId: string
  mode: RoundMode
  idx: number
  total: number | null
  prompt: Prompt
  picked: number
  correctIdx: number
  choices: RevealChoice[]
  titles: { original: string; mexico: string; spain: string | null }
  movieId: string
  points: number
  hinted: boolean
  hud: Hud
  roundOver: boolean
}

export type LevelView = { level: number; xp: number; xpIntoLevel: number; xpForNext: number }

export type Results = {
  roundId: string
  mode: RoundMode
  status: 'finished' | 'completed'
  correct: number
  answered: number
  score: number
  xp: number
  level: LevelView
  levelUp: boolean
  filtered: boolean
  personalBest: { previous: number | null; isNew: boolean } | null
  newBadges: string[]
  daily: DailyResult | null
  board: { kind: BoardKind; counts: boolean; rank: number | null; groups: (GroupRef & { rank: number })[] } | null
  missed: MissedMovie[]
}

/** What a device loses when it takes another player's code (007 contracts/api.md). */
export type Replaces = { level: number; badges: number; nickname: string | null; groups: number; hasCode: boolean }

export type MissedMovie = { movieId: string; titles: RevealView['titles'] }

export type DailyResult = { date: string; marks: boolean[]; streak: number }

export type DailyStatus = {
  date: string
  status: 'available' | 'in-progress' | 'completed'
  lang: StartLanguage | null
  nextAt: string
  result: { score: number; correct: number; marks: boolean[] } | null
  unfinished: string | null
  streak: { days: number; doneToday: boolean }
}

export type Me = {
  level: LevelView
  best: { classic: number | null; survival: number | null }
  badges: { id: string; earned: boolean; awardedAt: string | null; progress?: { n: number; of: number } }[]
  unannounced: string[]
  daily: DailyStatus
  player: Player
  saved: SavedRound | null
}

/** The Classic or Survival round waiting to be continued. */
export type SavedRound = { roundId: string; mode: 'classic' | 'survival'; idx: number; total: number | null; score: number }

export type GroupRef = { id: string; name: string }

/** `public`: on the public leaderboards. `progress`: shared with their groups, hidden, or null until they're told (014). */
export type Player = { nickname: string | null; canJoin: boolean; public: boolean; progress: boolean | null; groups: GroupRef[] }

export type GroupView = {
  id: string
  name: string
  code: string
  /** This player manages it. */
  manager: boolean
  members: { ref: number; name: string | null; you: boolean; manager: boolean }[]
}
/** `group` is null once the player is out of it. */
export type GroupReply = { group: GroupView | null; player: Player }
/** Someone in a group. `progress` is null unless they share it. */
export type MemberView = {
  name: string | null
  shared: boolean | null
  progress: { level: LevelView; best: Me['best']; streak: number; badges: string[] } | null
}
/** What an invite shows. `joined` is the group's ID if this player is in it. */
export type InviteView = { name: string; members: number; joined: string | null }

export type BoardRow = { rank: number; name: string; score: number; ms: number; you: boolean; /** Only on a group's board. */ ref?: number }

export type BoardView = {
  kind: BoardKind
  period: string
  closesAt: string
  rows: BoardRow[]
  more: boolean
  you: { rank: number; score: number; ms: number } | null
  best: number | null
  previous: { names: string[]; score: number } | null
}

export type Current = { question: QuestionView } | { reveal: RevealView } | { results: Results } | Record<string, never>

export type Session = { deviceId: string; me: Me; current: Current; movieCounts: MovieCounts }

export type ReportStatus = { status: 'recorded' | 'already-reported' }
