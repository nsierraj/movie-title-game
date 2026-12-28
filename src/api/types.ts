// Response shapes from contracts/api.md, as the browser sees them. The browser never imports
// server code (tests/unit/imports.test.ts); server/views.ts holds the same shapes.
import type { LangTag, SourceType } from '../game/types.ts'

export type Hud = { score: number; combo: number; lives: number | null }
export type Prompt = { title: string; lang: LangTag; year: number; genre: string }

export type QuestionView = {
  roundId: string
  idx: number
  total: number | null
  prompt: Prompt
  choicesLang: LangTag
  choices: string[]
  hud: Hud
}

export type RevealChoice = { text: string; lang: LangTag; correct: boolean; types: SourceType[] }

export type RevealView = {
  roundId: string
  idx: number
  total: number | null
  prompt: Prompt
  picked: number
  correctIdx: number
  choices: RevealChoice[]
  titles: { original: string; mexico: string; spain: string | null }
  movieId: string
  points: number
  hud: Hud
  roundOver: boolean
}

export type LevelView = { level: number; xp: number; xpIntoLevel: number; xpForNext: number }

export type Results = {
  roundId: string
  mode: 'classic' | 'survival'
  status: 'finished' | 'completed'
  correct: number
  answered: number
  score: number
  xp: number
  level: LevelView
  levelUp: boolean
  personalBest: { previous: number | null; isNew: boolean }
  newBadges: string[]
}

export type Me = {
  level: LevelView
  best: { classic: number | null; survival: number | null }
  badges: { id: string; earned: boolean; awardedAt: string | null; progress?: { n: number; of: number } }[]
  unannounced: string[]
}

export type Current = { question: QuestionView } | { reveal: RevealView } | { results: Results } | Record<string, never>

export type Session = { deviceId: string; me: Me; current: Current }

export type ReportStatus = { status: 'recorded' | 'already-reported' }
