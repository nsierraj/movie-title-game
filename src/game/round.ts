// Pure round state machine (data-model.md Question and Round).
// start ─▶ question(open) ─answer─▶ reveal(locked) ─next─▶ question … ─▶ results
import type { Question, StartLanguage } from './types.ts'

export type RoundPhase = 'question' | 'reveal' | 'results'

export type RoundState = Readonly<{
  start: StartLanguage
  questions: readonly Question[]
  index: number
  answers: readonly (number | null)[]
  phase: RoundPhase
}>

export function startRound(questions: readonly Question[], start: StartLanguage): RoundState {
  return { start, questions, index: 0, answers: questions.map(() => null), phase: 'question' }
}

export function currentQuestion(state: RoundState): Question {
  return state.questions[state.index]
}

/** Lock the current question on the first answer; later input is ignored (FR-010). */
export function answer(state: RoundState, choiceIndex: number): RoundState {
  if (state.phase !== 'question') return state
  const q = currentQuestion(state)
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= q.choices.length) return state
  const answers = [...state.answers]
  answers[state.index] = choiceIndex
  return { ...state, answers, phase: 'reveal' }
}

export function next(state: RoundState): RoundState {
  if (state.phase !== 'reveal') return state
  if (state.index + 1 >= state.questions.length) return { ...state, phase: 'results' }
  return { ...state, index: state.index + 1, phase: 'question' }
}

export function isCorrect(state: RoundState, index: number): boolean {
  const picked = state.answers[index]
  return picked !== null && state.questions[index].choices[picked]?.correct === true
}

export function correctCount(state: RoundState): number {
  return state.questions.reduce((n, _, i) => n + (isCorrect(state, i) ? 1 : 0), 0)
}
