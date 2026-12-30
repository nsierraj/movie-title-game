// The no-leak boundary (constitution Principle IV, contracts/api.md "No-leak rule").
// Only this file builds what the API sends about a question. Before the lock a question goes out
// as a QuestionView: four texts, one language tag and what a hint took out, nothing that marks the right answer.
import { levelFor, type LevelView } from '../src/game/progress.ts'
import { dailyTotal } from '../src/game/daily.ts'
import type { GameConfig, LangTag, RoundMode, SourceType, StartLanguage } from '../src/game/types.ts'
import type { BoardResult } from './routes/board.ts'
import type { MissedMovie } from './routes/missed.ts'
import type { AnswerRow, RoundRow, StoredQuestion } from './db.ts'

export type Hud = { score: number; combo: number; lives: number | null }

export type QuestionView = {
  roundId: string
  mode: RoundMode
  idx: number
  total: number | null
  prompt: { title: string; lang: LangTag; year: number; genre: string }
  choicesLang: LangTag
  choices: string[]
  /** Hints left in the round; null in the daily, which has none. */
  hintsLeft: number | null
  /** Positions in `choices` the hint took out. */
  removed: number[]
  hud: Hud
}

export type RevealView = {
  roundId: string
  mode: RoundMode
  idx: number
  total: number | null
  /** The same prompt the question showed, so a reload on the reveal can redraw the screen. */
  prompt: QuestionView['prompt']
  picked: number
  correctIdx: number
  choices: { text: string; lang: LangTag; correct: boolean; types: SourceType[] }[]
  titles: { original: string; mexico: string; spain: string | null }
  movieId: string
  points: number
  hinted: boolean
  hud: Hud
  roundOver: boolean
}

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
  /** Played with filters, so it counts for no personal best or board. */
  filtered: boolean
  /** null for the daily and for filtered rounds, which have no personal best. */
  personalBest: { previous: number | null; isNew: boolean } | null
  newBadges: string[]
  /** null for the other modes. */
  daily: DailyResult | null
  /** null for Classic, and once the round's board has closed. */
  board: BoardResult | null
  /** The movies missed in this round, in the order asked. */
  missed: MissedMovie[]
}

/** `marks` is right or wrong per question, in order. `streak` counts this date. */
export type DailyResult = { date: string; marks: boolean[]; streak: number }

/** The answer language's tag: Mexican Spanish for an English start, American English otherwise. */
export function answerLang(start: StartLanguage): LangTag {
  return start === 'en' ? 'es-MX' : 'en-US'
}

export function totalFor(round: RoundRow, config: GameConfig): number | null {
  if (round.mode === 'daily') return dailyTotal(config)
  return round.mode === 'classic' ? config.classic.questionsPerRound : null
}

export function hudOf(round: RoundRow): Hud {
  return { score: round.score, combo: round.combo, lives: round.lives_left }
}

export function toQuestionView(q: StoredQuestion, round: RoundRow, hintsUsed: number, config: GameConfig): QuestionView {
  return {
    roundId: round.id,
    mode: round.mode,
    idx: q.idx,
    total: totalFor(round, config),
    prompt: promptOf(q, round),
    choicesLang: answerLang(round.start_lang),
    choices: q.choices.map((c) => c.text),
    hintsLeft: round.mode === 'daily' ? null : Math.max(0, config.hints.perRound - hintsUsed),
    removed: q.removed ?? [],
    hud: hudOf(round),
  }
}

function promptOf(q: StoredQuestion, round: RoundRow): QuestionView['prompt'] {
  const en = round.start_lang === 'en'
  return {
    title: en ? q.titles.original : q.titles.mexico,
    lang: en ? 'en-US' : 'es-MX',
    year: q.titles.year,
    genre: q.titles.genre,
  }
}

export function toRevealView(
  q: StoredQuestion,
  a: AnswerRow,
  round: RoundRow,
  hud: Hud,
  roundOver: boolean,
  config: GameConfig,
): RevealView {
  return {
    roundId: round.id,
    mode: round.mode,
    idx: q.idx,
    total: totalFor(round, config),
    prompt: promptOf(q, round),
    picked: a.choice,
    correctIdx: q.choices.findIndex((c) => c.correct),
    choices: q.choices.map((c) => ({ text: c.text, lang: c.lang, correct: c.correct, types: c.types })),
    titles: { original: q.titles.original, mexico: q.titles.mexico, spain: q.titles.spain },
    movieId: q.movieId,
    points: a.points,
    hinted: q.removed !== null,
    hud,
    roundOver,
  }
}

export function toResults(
  round: RoundRow,
  answered: number,
  xpAfter: number,
  previousBest: number | null,
  newBadges: string[],
  daily: DailyResult | null,
  board: BoardResult | null,
  missed: MissedMovie[],
  config: GameConfig,
): Results {
  const xp = round.xp_awarded ?? 0
  const before = levelFor(xpAfter - xp, config)
  const level = levelFor(xpAfter, config)
  return {
    roundId: round.id,
    mode: round.mode,
    status: round.status === 'completed' ? 'completed' : 'finished',
    correct: round.correct,
    answered,
    score: round.score,
    xp,
    level,
    levelUp: level.level > before.level,
    filtered: round.filter_json !== null,
    personalBest: daily || round.filter_json !== null ? null : { previous: previousBest, isNew: previousBest === null || round.score > previousBest },
    newBadges,
    daily,
    board,
    missed,
  }
}
