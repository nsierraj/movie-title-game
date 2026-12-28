// POST /v1/reports (spec US4, FR-023; contracts/api.md; data-model.md Report).
import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newDevice, post } from './helpers.ts'

const reportsOf = async (deviceId: string) =>
  (await env.DB.prepare('SELECT * FROM report WHERE device_id = ?').bind(deviceId).all<any>()).results

/** A device with a started round; `answered` answers its first question. */
async function begin(lang: 'en' | 'es' = 'en', answered = true) {
  const deviceId = await newDevice()
  const { json: q } = await post('/v1/rounds', { deviceId, mode: 'classic', lang })
  const body = { deviceId, roundId: q.roundId, idx: 0 }
  const reveal = answered ? (await post('/v1/rounds/answer', { ...body, choice: 0 })).json : null
  return { deviceId, body, reveal }
}

test('one call records the movie, language and time, all from the server', async () => {
  const { deviceId, body, reveal } = await begin('es')
  const res = await post('/v1/reports', { ...body, movieId: 'made-up-1999', lang: 'en', status: 'confirmed' })
  expect(res.status).toBe(200)
  expect(res.json).toEqual({ status: 'recorded' })
  const [row, ...more] = await reportsOf(deviceId)
  expect(more).toEqual([])
  expect(row).toMatchObject({ movie_id: reveal.movieId, start_lang: 'es', status: 'open', resolved_at: null })
  expect(row.id).toMatch(/^[0-9a-f]{8}$/)
  expect(Math.abs(Date.now() - Date.parse(row.created_at))).toBeLessThan(60_000)
})

test('the same device reporting the movie again is told so, even at the same moment', async () => {
  const { deviceId, body } = await begin()
  const both = await Promise.all([post('/v1/reports', body), post('/v1/reports', body)])
  expect(both.map((r) => r.json.status).sort()).toEqual(['already-reported', 'recorded'])
  expect((await post('/v1/reports', body)).json).toEqual({ status: 'already-reported' })
  expect(await reportsOf(deviceId)).toHaveLength(1)
})

test('a resolved report still counts as already reported, and stays resolved', async () => {
  const { deviceId, body } = await begin()
  await post('/v1/reports', body)
  await env.DB.prepare("UPDATE report SET status = 'dismissed' WHERE device_id = ?").bind(deviceId).run()
  expect((await post('/v1/reports', body)).json).toEqual({ status: 'already-reported' })
  expect((await reportsOf(deviceId))[0].status).toBe('dismissed')
})

test('a question that is unanswered, not dealt or malformed records nothing', async () => {
  const { deviceId, body } = await begin('en', false)
  const refused = async (extra: object) => {
    const { status, json } = await post('/v1/reports', { ...body, ...extra })
    return [status, json.error]
  }
  expect(await refused({})).toEqual([409, 'stale'])
  expect(await refused({ idx: 99 })).toEqual([409, 'stale'])
  expect(await refused({ idx: '0' })).toEqual([400, 'bad-request'])
  expect(await refused({ roundId: 'nope' })).toEqual([404, 'not-found'])
  expect(await reportsOf(deviceId)).toEqual([])
})

test("another device's round cannot be reported", async () => {
  const { body } = await begin()
  const other = await newDevice()
  const res = await post('/v1/reports', { ...body, deviceId: other })
  expect([res.status, res.json.error]).toEqual([404, 'not-found'])
  expect(await reportsOf(other)).toEqual([])
})
