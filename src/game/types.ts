// Shared types. See specs/001-classic-mode-prototype/data-model.md.
// Type aliases only (no enums), so Node can strip them (research R3).

export type StartLanguage = 'en' | 'es'
export type LangTag = 'en-US' | 'es-MX' | 'es-ES'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type SourceType = 'similar' | 'literal' | 'spain' | 'invented'
export type Rating = 'G' | 'PG' | 'PG-13' | 'R' | 'NR'
export type Status = 'draft' | 'approved' | 'dropped'
export type GenreKey =
  | 'action'
  | 'comedy'
  | 'crime'
  | 'drama'
  | 'musical'
  | 'romance'
  | 'thriller'
  | 'western'

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard']
export const SOURCE_TYPES: readonly SourceType[] = ['similar', 'literal', 'spain', 'invented']

/** The four wrong-answer options for one starting language; each may be null. */
export type WrongOptions = Record<SourceType, string | null>

export type Titles = {
  original: string
  mexico: string
  /** null = Spain kept the original title */
  spain: string | null
}

/** The only movie data the browser receives (data-model.md PlayableMovie). */
export type PlayableMovie = {
  id: string
  year: number
  genre: GenreKey
  difficulty: Difficulty
  /** US age rating, for the filters. */
  rating: Rating
  titles: Titles
  alsoValid: { en: string[]; es: string[] }
  startEn: WrongOptions
  startEs: WrongOptions
  pinned: SourceType[]
}

export type Source = { label: string; url: string }

/** One movie as the owner maintains it (data-model.md MovieRecord). */
export type MovieRecord = PlayableMovie & {
  status: Status
  sources: Source[]
  notes?: string
  tmdbId?: number | null
}

/** A title shown as an option (data-model.md Choice). */
export type Choice = {
  text: string
  lang: LangTag
  correct: boolean
  types: SourceType[]
}

/** One movie in one starting language (data-model.md Question). */
export type Question = {
  movieId: string
  startLanguage: StartLanguage
  prompt: { title: string; lang: LangTag; year: number; genre: GenreKey }
  choices: Choice[]
  movie: PlayableMovie
}

/** Combo table row: the multiplier applies from `from` right answers in a row. */
export type ComboRow = { from: number; x: number }

/** Badge rules (specs/002-progression-survival/contracts/config-schema.md "Badges"). */
export const BADGE_RULES_WITH_N = [
  'roundsFinished',
  'survivalCorrect',
  'survivalFlawlessStart',
  'spainRejected',
  'literalPicked',
  'distinctMoviesCorrect',
  'classicRoundsOneDay',
  'returnAfterDays',
  'lastLifeStreak',
  'dailyStreak',
  'boardFirst',
] as const
export const BADGE_RULES_WITHOUT_N = ['perfectClassic', 'bothLanguages', 'beatPersonalBest', 'zeroClassic', 'reportConfirmed'] as const
export type BadgeRule = (typeof BADGE_RULES_WITH_N)[number] | (typeof BADGE_RULES_WITHOUT_N)[number]
export type BadgeDef = { id: string; rule: BadgeRule; n?: number }

/** What the API calls a round. The daily is stored as a Classic row with a date (server/db.ts). */
export type RoundMode = 'classic' | 'survival' | 'daily'

export type LevelName = { en: string; es: string }
export type SurvivalStep = { difficulty: Difficulty; count: number | null }

/** Tunable values (data-model.md GameConfig, contracts/config-schema.md). */
export type GameConfig = {
  version: number
  classic: {
    questionsPerRound: number
    mix: Record<Difficulty, number>
    borrowOrder: Record<Difficulty, Difficulty[]>
  }
  choices: { perQuestion: number }
  lengthWarning: { min: number; max: number }
  release: { minPerDifficulty: Record<Difficulty, number> }
  scoring: { points: Record<Difficulty, number> }
  combo: ComboRow[]
  xp: { scoreDivisor: number; dailyBonus: number }
  levels: { costBase: number; names: LevelName[] }
  survival: { lives: number; sequence: SurvivalStep[] }
  daily: { mix: Record<Difficulty, number> }
  filters: { minMovies: number; decades: { id: string; from?: number; to?: number }[] }
  dayTimeZone: string
  limits: { roundsPerDevicePerDay: number; codeTriesPerDay: number }
  nickname: { minLength: number; maxLength: number; changesPerDay: number }
  hints: { perRound: number; remove: number; pointsFactor: number }
  groups: { minLength: number; maxLength: number; perPlayer: number; members: number; codeTriesPerDay: number }
  badges: BadgeDef[]
}

export type IssueCode =
  | 'RC-01'
  | 'RC-02'
  | 'RC-03'
  | 'RC-04'
  | 'RC-05'
  | 'RC-06'
  | 'RC-07'
  | 'RC-08'
  | 'RC-09'
  | 'RC-11'
  | 'RC-12'
  | 'RC-13'

export type Issue = {
  level: 'error' | 'warning'
  code: IssueCode
  id?: string
  start?: StartLanguage
  message: string
}
