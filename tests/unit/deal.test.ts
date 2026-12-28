import { describe, expect, test } from 'vitest'
import { dealRound } from '../../src/game/deal.ts'
import { createRng } from '../../src/game/random.ts'
import { DIFFICULTIES, type MovieRecord, type PlayableMovie } from '../../src/game/types.ts'
import { loadConfig, loadFixtureCatalog } from './helpers.ts'

const config = loadConfig()
const approved: PlayableMovie[] = loadFixtureCatalog().filter((m) => m.status === 'approved')
const rank = (d: string) => DIFFICULTIES.indexOf(d as (typeof DIFFICULTIES)[number])

// Freshness: the caller passes `lastShown` (movie ID → last shown time). In step 2 the Worker builds
// it per device from data-model.md RoundQuestion.shown_at (server/db.ts lastShown).
describe('dealRound (research R6, FR-001/FR-002)', () => {
  test('deals questionsPerRound questions in the configured mix', () => {
    const round = dealRound(approved, config, {}, 'en', createRng(1))
    expect(round).toHaveLength(config.classic.questionsPerRound)
    for (const d of DIFFICULTIES) {
      expect(round.filter((q) => q.movie.difficulty === d)).toHaveLength(config.classic.mix[d])
    }
  })

  test('orders questions easy to hard', () => {
    const ranks = dealRound(approved, config, {}, 'es', createRng(2)).map((q) => rank(q.movie.difficulty))
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
  })

  test('never repeats a movie within a round', () => {
    for (let seed = 0; seed < 30; seed++) {
      const ids = dealRound(approved, config, {}, 'en', createRng(seed)).map((q) => q.movieId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  test('a short difficulty borrows in borrowOrder order', () => {
    // Only 1 hard movie: hard borrows from medium first (borrowOrder.hard = [medium, easy]).
    const hardOnce = approved.filter((m) => m.difficulty !== 'hard' || m.id === 'high-noon-1952')
    const round = dealRound(hardOnce, config, {}, 'en', createRng(3))
    expect(round).toHaveLength(config.classic.questionsPerRound)
    const counts = Object.fromEntries(DIFFICULTIES.map((d) => [d, round.filter((q) => q.movie.difficulty === d).length]))
    expect(counts.hard).toBe(1)
    expect(counts.medium).toBe(config.classic.mix.medium + 1)
    expect(counts.easy).toBe(config.classic.mix.easy)
  })

  test('a fixed seed gives a fixed round', () => {
    const a = dealRound(approved, config, {}, 'en', createRng(99))
    const b = dealRound(approved, config, {}, 'en', createRng(99))
    expect(a).toEqual(b)
  })

  test('prompt follows the starting language (FR-004, FR-007)', () => {
    const [q] = dealRound(approved, config, {}, 'en', createRng(4))
    expect(q.prompt.title).toBe(q.movie.titles.original)
    expect(q.prompt.lang).toBe('en-US')
    const [s] = dealRound(approved, config, {}, 'es', createRng(4))
    expect(s.prompt.title).toBe(s.movie.titles.mexico)
    expect(s.prompt.lang).toBe('es-MX')
  })

  test('every question has perQuestion choices with exactly one correct', () => {
    for (const q of dealRound(approved, config, {}, 'es', createRng(5))) {
      expect(q.choices).toHaveLength(config.choices.perQuestion)
      expect(q.choices.filter((c) => c.correct)).toHaveLength(1)
    }
  })

  test('only receives approved movies (records carry no status)', () => {
    const anyDraft = loadFixtureCatalog().some((m: MovieRecord) => m.status !== 'approved')
    expect(anyDraft).toBe(true)
    const ids = new Set(approved.map((m) => m.id))
    for (const q of dealRound(approved, config, {}, 'en', createRng(6))) expect(ids.has(q.movieId)).toBe(true)
  })

  // US4: fresh movies across rounds (research R6).
  const ofDifficulty = (round: ReturnType<typeof dealRound>, d: string) =>
    round.filter((q) => q.movie.difficulty === d).map((q) => q.movieId)

  test('unseen movies come before seen ones within a difficulty', () => {
    const easy = approved.filter((m) => m.difficulty === 'easy').map((m) => m.id)
    const seen = { [easy[0]]: '2027-01-01T00:00:00Z', [easy[1]]: '2027-01-02T00:00:00Z' }
    for (let seed = 0; seed < 20; seed++) {
      const picked = ofDifficulty(dealRound(approved, config, seen, 'en', createRng(seed)), 'easy')
      expect(picked).not.toContain(easy[0])
      expect(picked).not.toContain(easy[1])
    }
  })

  test('when every movie at a difficulty is seen, the least recently shown come first', () => {
    const hard = approved.filter((m) => m.difficulty === 'hard').map((m) => m.id)
    const seen = Object.fromEntries(hard.map((id, i) => [id, `2027-01-0${4 - i}T00:00:00Z`]))
    // hard[3] is the oldest, then hard[2].
    for (let seed = 0; seed < 20; seed++) {
      const picked = ofDifficulty(dealRound(approved, config, seen, 'en', createRng(seed)), 'hard')
      expect(picked.sort()).toEqual([hard[3], hard[2]].sort())
    }
  })

  test('borrowing takes leftovers in seen order too', () => {
    // Only 2 easy: easy borrows 1 from medium's leftover, then 1 from hard's leftovers.
    const easy = approved.filter((m) => m.difficulty === 'easy').map((m) => m.id)
    const pool = approved.filter((m) => m.difficulty !== 'easy' || easy.slice(0, 2).includes(m.id))
    const hard = pool.filter((m) => m.difficulty === 'hard').map((m) => m.id)
    const seen = Object.fromEntries(hard.map((id, i) => [id, `2027-01-0${i + 1}T00:00:00Z`]))
    // hard keeps hard[0] and hard[1] (oldest); leftovers hard[2], hard[3]; easy borrows hard[2].
    for (let seed = 0; seed < 20; seed++) {
      const round = dealRound(pool, config, seen, 'en', createRng(seed))
      const ids = round.map((q) => q.movieId)
      expect(ids).toContain(hard[2])
      expect(ids).not.toContain(hard[3])
      expect(round).toHaveLength(config.classic.questionsPerRound)
    }
  })
})
