// Classic rounds on the server (contracts/api.md; data-model.md Round, RoundQuestion, Answer, Progress).
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { correctIdx, newDevice, playClassic, post, wrongOf } from './helpers.ts'

const db = env.DB
const count = async (sql: string, ...args: unknown[]) =>
  (await db.prepare(sql).bind(...args).first<{ n: number }>())!.n
const progressOf = (id: string) => db.prepare('SELECT * FROM progress WHERE device_id = ?').bind(id).first<any>()
const difficultyOrder = { easy: 0, medium: 1, hard: 2 } as const

describe('dealing', () => {
  test('a round is 10 questions: 4 easy, 4 medium, 2 hard, easy to hard', async () => {
    const id = await newDevice()
    const { json, status } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', seed: 1 })
    expect(status).toBe(200)
    expect(json.total).toBe(10)
    expect(json.idx).toBe(0)
    const rows = (
      await db.prepare('SELECT difficulty FROM round_question WHERE round_id = ? ORDER BY idx').bind(json.roundId).all<{ difficulty: 'easy' | 'medium' | 'hard' }>()
    ).results.map((r) => r.difficulty)
    expect(rows.filter((d) => d === 'easy')).toHaveLength(4)
    expect(rows.filter((d) => d === 'medium')).toHaveLength(4)
    expect(rows.filter((d) => d === 'hard')).toHaveLength(2)
    expect([...rows].sort((a, b) => difficultyOrder[a] - difficultyOrder[b])).toEqual(rows)
  })

  test('freshness: the second round includes every movie the first left out, where the mix allows', async () => {
    const id = await newDevice()
    const first = await playClassic(id, 'en', { seed: 7 })
    const moviesOf = async (roundId: string) =>
      (await db.prepare('SELECT movie_id, difficulty FROM round_question WHERE round_id = ?').bind(roundId).all<{ movie_id: string; difficulty: string }>()).results
    const firstMovies = new Set((await moviesOf(first.results.roundId)).map((r) => r.movie_id))
    const second = await playClassic(id, 'en', { seed: 8 })
    const secondMovies = new Set((await moviesOf(second.results.roundId)).map((r) => r.movie_id))
    const all = (await db.prepare('SELECT DISTINCT movie_id FROM round_question').all<{ movie_id: string }>()).results
    // The fixture has 6 easy, 5 medium, 4 hard: round 2 can hold every unseen movie (2 + 1 + 2).
    const unseen = [...new Set(all.map((r) => r.movie_id))].filter((m) => !firstMovies.has(m))
    for (const m of unseen) expect(secondMovies.has(m), m).toBe(true)
  })
})

describe('scoring and progress', () => {
  test('an all-right round scores 2,825 and earns 282 XP (PRD section 5)', async () => {
    const id = await newDevice()
    const { results, reveals } = await playClassic(id, 'en', { seed: 3 })
    expect(results.score).toBe(2825)
    expect(results.xp).toBe(282)
    expect(results.correct).toBe(10)
    expect(results.answered).toBe(10)
    expect(results.level).toEqual({ level: 2, xp: 282, xpIntoLevel: 182, xpForNext: 200 })
    expect(results.levelUp).toBe(true)
    expect(results.personalBest).toEqual({ previous: null, isNew: true })
    expect(reveals.map((r) => r.points)).toEqual([100, 100, 150, 150, 225, 300, 300, 300, 600, 600])
    expect(reveals.at(-1).roundOver).toBe(true)
  })

  test('a wrong answer scores 0 and resets the combo', async () => {
    const id = await newDevice()
    const { reveals } = await playClassic(id, 'es', { seed: 4, pick: (i, c) => (i === 2 ? wrongOf(c) : c) })
    expect(reveals[2].points).toBe(0)
    expect(reveals[2].hud.combo).toBe(0)
    expect(reveals[3].hud.combo).toBe(1)
  })

  test('Progress updates once per finished round, and a repeated next awards nothing again', async () => {
    const id = await newDevice()
    const { results } = await playClassic(id, 'en', { seed: 5, pick: (i, c) => (i < 5 ? c : wrongOf(c)) })
    const p = await progressOf(id)
    expect(p.xp).toBe(results.xp)
    expect(p.best_classic).toBe(results.score)
    expect(p.rounds_finished).toBe(1)
    const again = await post('/v1/rounds/next', { deviceId: id, roundId: results.roundId, idx: 9 })
    expect(again.json.results).toEqual(results)
    expect(await progressOf(id)).toEqual(p)
    expect(await count('SELECT rounds AS n FROM play_day WHERE device_id = ?', id)).toBe(1)
  })

  test('the second round reports the previous best; an equal score is not a new best', async () => {
    const id = await newDevice()
    const allWrong = { pick: (_i: number, c: number) => wrongOf(c) }
    await playClassic(id, 'en', { seed: 6, ...allWrong })
    const second = await playClassic(id, 'en', { seed: 9, ...allWrong })
    expect(second.results.personalBest).toEqual({ previous: 0, isNew: false })
  })
})

describe('answers', () => {
  test('a repeated answer returns the same reveal and stores one row', async () => {
    const id = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', seed: 2 })
    const body = { deviceId: id, roundId: q.roundId, idx: 0, choice: 1 }
    const first = await post('/v1/rounds/answer', body)
    const second = await post('/v1/rounds/answer', { ...body, choice: 2 })
    expect(second.json).toEqual(first.json)
    expect(await count('SELECT COUNT(*) AS n FROM answer WHERE round_id = ?', q.roundId)).toBe(1)
  })

  test('two answers at once: one row, scored once', async () => {
    const id = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', seed: 2 })
    const c = await correctIdx(q.roundId, 0)
    const body = { deviceId: id, roundId: q.roundId, idx: 0, choice: c }
    await Promise.all([post('/v1/rounds/answer', body), post('/v1/rounds/answer', body)])
    expect(await count('SELECT COUNT(*) AS n FROM answer WHERE round_id = ?', q.roundId)).toBe(1)
    expect(await count('SELECT score AS n FROM round WHERE id = ?', q.roundId)).toBe(100)
  })

  test('a wrong idx gets 409 stale', async () => {
    const id = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })
    const r = await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 3, choice: 0 })
    expect(r.status).toBe(409)
    expect(r.json).toEqual({ error: 'stale' })
  })

  test("another device's round gets 404", async () => {
    const a = await newDevice()
    const b = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: a, mode: 'classic', lang: 'en' })
    const r = await post('/v1/rounds/answer', { deviceId: b, roundId: q.roundId, idx: 0, choice: 0 })
    expect(r.status).toBe(404)
    expect((await post('/v1/rounds/next', { deviceId: b, roundId: q.roundId, idx: 0 })).status).toBe(404)
  })

  test('the reveal reads the titles stored with the question, not the current catalog', async () => {
    const id = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', seed: 2 })
    const row = await db.prepare('SELECT titles_json FROM round_question WHERE round_id = ? AND idx = 0').bind(q.roundId).first<{ titles_json: string }>()
    const titles = { ...JSON.parse(row!.titles_json), original: 'Removed Movie', mexico: 'Película retirada' }
    await db.prepare('UPDATE round_question SET titles_json = ?, movie_id = ? WHERE round_id = ? AND idx = 0')
      .bind(JSON.stringify(titles), 'no-longer-in-catalog-1999', q.roundId)
      .run()
    const r = await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 0, choice: 0 })
    expect(r.status).toBe(200)
    expect(r.json.titles.original).toBe('Removed Movie')
    expect(r.json.movieId).toBe('no-longer-in-catalog-1999')
  })
})

describe('abandon and resume', () => {
  test('starting a new round abandons the old one, which awards nothing', async () => {
    const id = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', seed: 2 })
    await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 0, choice: await correctIdx(q.roundId, 0) })
    await post('/v1/rounds/next', { deviceId: id, roundId: q.roundId, idx: 0 })
    await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })
    const old = await db.prepare('SELECT status, xp_awarded FROM round WHERE id = ?').bind(q.roundId).first<any>()
    expect(old).toEqual({ status: 'abandoned', xp_awarded: null })
    expect((await progressOf(id)).xp).toBe(0)
    // Only the two questions actually shown count as seen.
    expect(await count('SELECT COUNT(*) AS n FROM round_question WHERE round_id = ? AND shown_at IS NOT NULL', q.roundId)).toBe(2)
  })

  test('session mid-round returns the same question, then the reveal once answered', async () => {
    const id = await newDevice()
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'es', seed: 2 })
    const s1 = await post('/v1/session', { deviceId: id })
    expect(s1.json.current).toEqual({ question: q })
    const a = await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 0, choice: 2 })
    const s2 = await post('/v1/session', { deviceId: id })
    expect(s2.json.current).toEqual({ reveal: a.json })
  })
})

describe('limits', () => {
  test('past limits.roundsPerDevicePerDay, starting a round gets 429', async () => {
    const id = await newDevice()
    const now = new Date().toISOString()
    const stmt = db.prepare(
      "INSERT INTO round (id, device_id, mode, start_lang, status, config_version, started_at) VALUES (?, ?, 'classic', 'en', 'abandoned', 2, ?)",
    )
    await db.batch(Array.from({ length: 100 }, () => stmt.bind(crypto.randomUUID(), id, now)))
    const r = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })
    expect(r.status).toBe(429)
    expect(r.json).toEqual({ error: 'too-many-rounds' })
  })
})

describe('ending a round twice at once', () => {
  test('two next calls for the last question: one finished round, one play-day count', async () => {
    const id = await newDevice()
    const { json: q0 } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', seed: 2 })
    let q = q0
    for (let i = 0; i < 9; i++) {
      await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: i, choice: 0 })
      q = (await post('/v1/rounds/next', { deviceId: id, roundId: q.roundId, idx: i })).json.question
    }
    await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 9, choice: 0 })
    const body = { deviceId: id, roundId: q.roundId, idx: 9 }
    const [a, b] = await Promise.all([post('/v1/rounds/next', body), post('/v1/rounds/next', body)])
    expect(a.json.results).toEqual(b.json.results)
    const p = await progressOf(id)
    expect(p.rounds_finished).toBe(1)
    expect(p.xp).toBe(a.json.results.xp)
    expect(await count('SELECT rounds AS n FROM play_day WHERE device_id = ?', id)).toBe(1)
  })
})

describe('resuming results', () => {
  test('after a round ends, session returns its results once, then nothing', async () => {
    const id = await newDevice()
    const { results } = await playClassic(id, 'en', { seed: 2 })
    const first = await post('/v1/session', { deviceId: id })
    expect(first.json.current).toEqual({ results })
    const second = await post('/v1/session', { deviceId: id })
    expect(second.json.current).toEqual({})
  })

  test('no results resume once a newer round has started, or for an abandoned round', async () => {
    const id = await newDevice()
    await playClassic(id, 'en', { seed: 2 })
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })
    await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' }) // abandons q's round
    const s = await post('/v1/session', { deviceId: id })
    expect(Object.keys(s.json.current)).toEqual(['question'])
    expect(s.json.current.question.roundId).not.toBe(q.roundId)
  })
})
