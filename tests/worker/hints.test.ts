// Hints over the API (specs/011-hints/contracts/api.md).
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import { correctIdx, newDevice, playSurvival, post, today } from './helpers.ts'

const { hints, scoring } = config
const start = async (id: string, mode = 'classic', lang = 'en') => (await post('/v1/rounds', { deviceId: id, mode, lang, seed: 3 })).json
const hint = (id: string, q: any) => post('/v1/rounds/hint', { deviceId: id, roundId: q.roundId, idx: q.idx })
const answer = (id: string, q: any, choice: number) => post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: q.idx, choice })
const next = async (id: string, q: any) => (await post('/v1/rounds/next', { deviceId: id, roundId: q.roundId, idx: q.idx })).json
const badges = async (id: string) =>
  (await post('/v1/session', { deviceId: id })).json.me.badges.filter((b: any) => b.earned).map((b: any) => b.id)

/** Plays to the end, always right, with a hint on the questions in `at`. */
async function play(id: string, mode: string, at: number[]) {
  let q = await start(id, mode)
  for (;;) {
    if (at.includes(q.idx)) expect((await hint(id, q)).status).toBe(200)
    await answer(id, q, await correctIdx(q.roundId, q.idx))
    const n = await next(id, q)
    if (n.results) return n.results
    q = n.question
  }
}

describe.each(['en', 'es'])('starting in %s', (lang) => {
  test('never removes the right title, in any question (SC-001)', async () => {
    for (let i = 0; i < 25; i++) {
      const id = await newDevice()
      const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang, seed: i })
      const { json } = await hint(id, q)
      expect(json).toEqual({ ...q, hintsLeft: hints.perRound - 1, removed: json.removed })
      expect(new Set(json.removed).size).toBe(hints.remove)
      expect(json.removed).not.toContain(await correctIdx(q.roundId, 0))
    }
  })
})

test('half the points, the combo goes on, and the reveal says so', async () => {
  const id = await newDevice()
  const q = await start(id)
  expect(q).toMatchObject({ hintsLeft: hints.perRound, removed: [] })
  await hint(id, q)
  const { json } = await answer(id, q, await correctIdx(q.roundId, 0))
  expect(json).toMatchObject({ points: scoring.points.easy * hints.pointsFactor, hinted: true, hud: { combo: 1 } })
  const { question } = await next(id, q)
  expect(question).toMatchObject({ hintsLeft: hints.perRound - 1, removed: [] })
  expect((await answer(id, question, await correctIdx(q.roundId, 1))).json).toMatchObject({ points: scoring.points.easy, hinted: false, hud: { combo: 2 } })
})

test('a removed title is refused, and a miss with a hint is a normal miss', async () => {
  const id = await newDevice()
  const q = await start(id, 'survival')
  const { removed } = (await hint(id, q)).json
  expect((await answer(id, q, removed[0])).status).toBe(400)
  const c = await correctIdx(q.roundId, 0)
  const other = [0, 1, 2, 3].find((i) => i !== c && !removed.includes(i))!
  expect((await answer(id, q, other)).json).toMatchObject({ points: 0, hud: { combo: 0, lives: config.survival.lives - 1 } })
})

test('repeats, requests at once and a reload spend one hint and show the same titles', async () => {
  const id = await newDevice()
  const q = await start(id)
  const all = await Promise.all([1, 2, 3].map(() => hint(id, q)))
  for (const r of all) expect(r.json).toEqual(all[0].json)
  expect(all[0].json.hintsLeft).toBe(hints.perRound - 1)
  expect((await post('/v1/session', { deviceId: id })).json.current.question).toEqual(all[0].json)
})

test('refused: none left, answered, another question, the daily, and someone else', async () => {
  const id = await newDevice()
  let q = await start(id)
  for (let i = 0; i < hints.perRound; i++) {
    expect((await hint(id, q)).status).toBe(200)
    await answer(id, q, await correctIdx(q.roundId, q.idx))
    expect((await hint(id, q)).json.error).toBe('stale')
    q = (await next(id, q)).question
  }
  expect(q.hintsLeft).toBe(0)
  expect(await hint(id, q)).toMatchObject({ status: 409, json: { error: 'stale' } })
  expect((await hint(id, { ...q, idx: q.idx + 1 })).status).toBe(409)
  expect((await hint(await newDevice(), q)).status).toBe(404)
  const now = '2041-02-03T17:00:00Z'
  const daily = (await post('/v1/daily', { deviceId: id, date: await today(id, now), lang: 'en', now })).json.question
  expect(daily).toMatchObject({ hintsLeft: null, removed: [] })
  expect((await hint(id, daily)).status).toBe(400)
})

describe('badges (FR-008)', () => {
  test('a perfect Classic round needs no hints; it still counts as a best', async () => {
    const [clean, hinted] = [await newDevice(), await newDevice()]
    expect((await play(clean, 'classic', [])).newBadges).toContain('full-marquee')
    const results = await play(hinted, 'classic', [9])
    expect(results).toMatchObject({ correct: 10, personalBest: { isNew: true } })
    expect(results.newBadges).not.toContain('full-marquee')
    expect(await badges(hinted)).not.toContain('full-marquee')
  })

  test('the first 15 in Survival need no hints', async () => {
    const [clean, hinted] = [await newDevice(), await newDevice()]
    expect((await playSurvival(clean, 'en')).results.newBadges).toContain('not-a-scratch')
    expect((await play(hinted, 'survival', [14])).newBadges).not.toContain('not-a-scratch')
  })
})

test('a mid-round hint is stored on its own question only', async () => {
  const id = await newDevice()
  const q = await start(id)
  await hint(id, q)
  const rows = (await env.DB.prepare('SELECT hint_json FROM round_question WHERE round_id = ? ORDER BY idx').bind(q.roundId).all<any>()).results
  expect(rows.filter((r) => r.hint_json !== null)).toHaveLength(1)
})
