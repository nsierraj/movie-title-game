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
  rating: Rating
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
  release: { minApproved: number }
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
  | 'RC-10'
  | 'RC-11'

export type Issue = {
  level: 'error' | 'warning'
  code: IssueCode
  id?: string
  start?: StartLanguage
  message: string
}
