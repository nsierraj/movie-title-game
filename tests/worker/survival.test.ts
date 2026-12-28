// Survival runs on the server (spec FR-011 to FR-013; data-model.md Round.lives_left, Progress.best_survival).
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { catalog, config } from '../../server/context.ts'
import { difficultyAt } from '../../src/game/survival.ts'
import { correctIdx, newDevice, playClassic, playSurvival, post, wrongOf } from './helpers.ts'

const { lives } = config.survival
const roundRow = (id: string) => env.DB.prepare('SELECT * FROM round WHERE id = ?').bind(id).first<any>()
const progressOf = (id: string) => env.DB.prepare('SELECT * FROM progress WHERE device_id = ?').bind(id).first<any>()
const dealtOf = async (roundId: string) =>
  (await env.DB.prepare('SELECT idx, movie_id, difficulty FROM round_question WHERE round_id = ? ORDER BY idx').bind(roundId).all<{ idx: number; movie_id: string; difficulty: string }>()).results
const missAt = (...at: number[]) => (idx: number, c: number) => (at.includes(idx) ? wrongOf(c) : c)

/** Answer question q (right or wrong) and return the reveal. */
async function answer(deviceId: string, q: any, right: boolean) {
  const c = await correctIdx(q.roundId, q.idx)
  return (await post('/v1/rounds/answer', { deviceId, roundId: q.roundId, idx: q.idx, choice: right ? c : wrongOf(c) })).json
}
const next = (deviceId: string, q: any) => post('/v1/rounds/next', { deviceId, roundId: q.roundId, idx: q.idx })
const start = async (deviceId: string, lang = 'en') => (await post('/v1/rounds', { deviceId, mode: 'survival', lang, seed: 5 })).json

test('a run starts with every life, no total, and only question 0 dealt', async () => {
  const id = await newDevice()
  const q = await start(id)
  expect(q).toMatchObject({ idx: 0, total: null, hud: { score: 0, combo: 0, lives } })
  expect(await dealtOf(q.roundId)).toHaveLength(1)
  expect(await roundRow(q.roundId)).toMatchObject({ mode: 'survival', lives_left: lives, status: 'active' })
})

test('an unknown mode is refused', async () => {
  const id = await newDevice()
  expect((await post('/v1/rounds', { deviceId: id, mode: 'daily', lang: 'en' })).status).toBe(400)
})

describe('lives', () => {
  test('only a miss costs a life, and the third miss ends the run as finished', async () => {
    const id = await newDevice()
    const { questions, reveals, results } = await playSurvival(id, 'en', { seed: 1, pick: missAt(0, 3, 6) })
    expect(reveals.map((r) => r.hud.lives)).toEqual([2, 2, 2, 1, 1, 1, 0])
    expect(questions.map((q) => q.hud.lives)).toEqual([3, 2, 2, 2, 1, 1, 1])
    expect(reveals.map((r) => r.roundOver)).toEqual([false, false, false, false, false, false, true])
    expect(results).toMatchObject({ mode: 'survival', status: 'finished', answered: 7, correct: 4 })
    expect(await roundRow(results.roundId)).toMatchObject({ status: 'finished', lives_left: 0 })
  })

  test('a repeated or concurrent answer costs one life, and an old reveal keeps its lives', async () => {
    const id = await newDevice()
    const q = await start(id)
    const wrong = wrongOf(await correctIdx(q.roundId, 0))
    const body = { deviceId: id, roundId: q.roundId, idx: 0, choice: wrong }
    const [a, b] = await Promise.all([post('/v1/rounds/answer', body), post('/v1/rounds/answer', body)])
    expect(a.json).toEqual(b.json)
    expect((await roundRow(q.roundId)).lives_left).toBe(lives - 1)
    const q1 = (await next(id, q)).json.question
    await answer(id, q1, false)
    expect((await post('/v1/rounds/answer', body)).json).toEqual(a.json)
  })
})

test("a run keeps its own lives if the config's number changes mid-run", async () => {
  const id = await newDevice()
  const q = await start(id)
  await env.DB.prepare('UPDATE round SET lives_left = 5 WHERE id = ?').bind(q.roundId).run() // as if it started with 5
  const r = await answer(id, q, false)
  expect(r.hud.lives).toBe(4)
})

describe('dealing', () => {
  test('no repeats, and each question has its position\'s difficulty while movies last', async () => {
    const id = await newDevice()
    const { results } = await playSurvival(id, 'es', { seed: 2 })
    const dealt = await dealtOf(results.roundId)
    expect(new Set(dealt.map((d) => d.movie_id)).size).toBe(dealt.length)
    const left: Record<string, number> = {}
    for (const m of catalog) left[m.difficulty] = (left[m.difficulty] ?? 0) + 1
    for (const d of dealt) {
      const want = difficultyAt(d.idx, config)
      if (left[want] > 0) expect(d.difficulty, `question ${d.idx + 1}`).toBe(want)
      left[d.difficulty]--
    }
  })

  test('two next requests at once deal one question', async () => {
    const id = await newDevice()
    const q = await start(id)
    await answer(id, q, true)
    const [a, b] = await Promise.all([next(id, q), next(id, q)])
    expect(a.status).toBe(200)
    expect(a.json).toEqual(b.json)
    expect(await dealtOf(q.roundId)).toHaveLength(2)
    expect((await next(id, q)).json).toEqual(a.json)
  })

  test('two next requests at once for the last movie both return it', async () => {
    const id = await newDevice()
    let q = await start(id)
    for (let i = 0; i < catalog.length - 2; i++) {
      await answer(id, q, true)
      q = (await next(id, q)).json.question
    }
    await answer(id, q, true)
    const [a, b] = await Promise.all([next(id, q), next(id, q)])
    expect(a.json.question.idx).toBe(catalog.length - 1)
    expect(a.json).toEqual(b.json)
  })

  test('next before answering is stale', async () => {
    const id = await newDevice()
    const q = await start(id)
    expect((await next(id, q)).status).toBe(409)
    expect(await dealtOf(q.roundId)).toHaveLength(1)
  })
})

describe('completed run', () => {
  test('answering everything right ends as completed after every movie', async () => {
    const id = await newDevice()
    const { reveals, results } = await playSurvival(id, 'en', { seed: 3 })
    expect(results).toMatchObject({ status: 'completed', answered: catalog.length, correct: catalog.length })
    expect(reveals.map((r) => r.roundOver)).toEqual(reveals.map((_, i) => i === catalog.length - 1))
    expect((await progressOf(id)).best_survival).toBe(results.score)
  })

  test('a miss on the last movie with a life left still completes; on the last life it finishes', async () => {
    const last = catalog.length - 1
    const one = await playSurvival(await newDevice(), 'en', { pick: missAt(last) })
    expect(one.results.status).toBe('completed')
    const three = await playSurvival(await newDevice(), 'en', { pick: missAt(0, 1, last) })
    expect(three.results).toMatchObject({ status: 'finished', answered: catalog.length })
  })
})

test('the Survival best is its own, and only a higher score replaces it', async () => {
  const id = await newDevice()
  const classic = await playClassic(id, 'en', { seed: 1 })
  const good = await playSurvival(id, 'en', { pick: missAt(4, 5, 6) })
  expect(good.results.personalBest).toEqual({ previous: null, isNew: true })
  const bad = await playSurvival(id, 'en', { pick: missAt(0, 1, 2) })
  expect(bad.results).toMatchObject({ score: 0, xp: 0, personalBest: { previous: good.results.score, isNew: false } })
  expect(await progressOf(id)).toMatchObject({
    best_classic: classic.results.score,
    best_survival: good.results.score,
    rounds_finished: 3,
    xp: classic.results.xp + good.results.xp,
  })
})

test('two next requests on the final reveal award the run once', async () => {
  const id = await newDevice()
  let q = await start(id)
  await answer(id, q, true)
  for (let i = 0; i < lives; i++) {
    q = (await next(id, q)).json.question
    await answer(id, q, false)
  }
  const [a, b] = await Promise.all([next(id, q), next(id, q)])
  expect(a.json.results.status).toBe('finished')
  expect(a.json).toEqual(b.json)
  expect(await progressOf(id)).toMatchObject({ rounds_finished: 1, xp: a.json.results.xp })
  expect((await next(id, q)).json).toEqual(a.json)
})

test('session resumes a run on its question, then on its final reveal', async () => {
  const id = await newDevice()
  let q = await start(id)
  await answer(id, q, false)
  q = (await next(id, q)).json.question
  expect((await post('/v1/session', { deviceId: id })).json.current.question).toEqual(q)
  await answer(id, q, false)
  q = (await next(id, q)).json.question
  const r = await answer(id, q, false)
  expect(r.roundOver).toBe(true)
  expect((await post('/v1/session', { deviceId: id })).json.current.reveal).toEqual(r)
})
