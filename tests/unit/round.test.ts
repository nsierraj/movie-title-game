import { describe, expect, test } from 'vitest'
import { dealRound } from '../../src/game/deal.ts'
import { createRng } from '../../src/game/random.ts'
import { answer, correctCount, currentQuestion, next, startRound } from '../../src/game/round.ts'
import type { PlayableMovie } from '../../src/game/types.ts'
import { loadConfig, loadFixtureCatalog } from './helpers.ts'

const config = loadConfig()
const approved: PlayableMovie[] = loadFixtureCatalog().filter((m) => m.status === 'approved')
const questions = () => dealRound(approved, config, {}, 'en', createRng(8))
const correctIndex = (s: ReturnType<typeof startRound>) => currentQuestion(s).choices.findIndex((c) => c.correct)

describe('round state machine (data-model Question and Round)', () => {
  test('starts with question 0 open', () => {
    const s = startRound(questions(), 'en')
    expect(s.index).toBe(0)
    expect(s.phase).toBe('question')
    expect(s.answers.every((a) => a === null)).toBe(true)
  })

  test('the first answer locks the question; a second answer is ignored (FR-010)', () => {
    const s0 = startRound(questions(), 'en')
    const s1 = answer(s0, 2)
    expect(s1.phase).toBe('reveal')
    expect(s1.answers[0]).toBe(2)
    const s2 = answer(s1, 1)
    expect(s2).toBe(s1)
    expect(s2.answers[0]).toBe(2)
  })

  test('next only works after an answer', () => {
    const s0 = startRound(questions(), 'en')
    expect(next(s0)).toBe(s0)
  })

  test('next after the last question goes to results with the correct count', () => {
    let s = startRound(questions(), 'en')
    let expected = 0
    for (let i = 0; i < s.questions.length; i++) {
      const pickCorrect = i % 3 === 0
      const choice = pickCorrect ? correctIndex(s) : (correctIndex(s) + 1) % config.choices.perQuestion
      if (pickCorrect) expected++
      s = next(answer(s, choice))
    }
    expect(s.phase).toBe('results')
    expect(correctCount(s)).toBe(expected)
  })

  test('answers outside the choice range are ignored', () => {
    const s0 = startRound(questions(), 'en')
    expect(answer(s0, 7)).toBe(s0)
    expect(answer(s0, -1)).toBe(s0)
  })
})
