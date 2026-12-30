// Recovery codes over the API (specs/007-recovery-code/contracts/api.md).
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import { correctIdx, newDevice, playClassic, playDaily, playSurvival, post, today, wrongOf } from './helpers.ts'

const get = (deviceId: string, replace?: string) => post('/v1/recovery', { deviceId, replace })
const use = (deviceId: string, code: unknown, more = {}) => post('/v1/recovery/use', { deviceId, code, ...more })
const session = async (deviceId: string) => (await post('/v1/session', { deviceId })).json
const nameOf = async (deviceId: string) => (await session(deviceId)).me.player.nickname
const WRONG = 'CCCC-CCCC-CCCC'

async function player(name?: string): Promise<{ id: string; code: string }> {
  const id = await newDevice()
  await playClassic(id, 'en')
  if (name) await post('/v1/nickname', { deviceId: id, name })
  return { id, code: (await get(id)).json.code }
}

describe('getting a code', () => {
  test('needs a finished round, then stays the same', async () => {
    const id = await newDevice()
    expect(await get(id)).toMatchObject({ status: 409, json: { error: 'no-progress' } })
    await playClassic(id, 'es')
    const { code } = (await get(id)).json
    expect(code).toMatch(/^[346789CDFHJKMNPQRTVWXY]{12}$/)
    expect((await get(id)).json).toEqual({ code })
  })

  test('two requests at once give the same code', async () => {
    const id = await newDevice()
    await playClassic(id, 'es')
    const [a, b] = await Promise.all([get(id), get(id)])
    expect(a.json).toEqual(b.json)
  })

  test('a new code cancels the old one, and repeating the request changes nothing more', async () => {
    const { id, code } = await player()
    const next = (await get(id, code)).json.code
    expect(next).not.toBe(code)
    expect((await get(id, code)).json.code).toBe(next)
    const other = await newDevice()
    expect(await use(other, code)).toMatchObject({ status: 404, json: { error: 'code-wrong' } })
    expect((await use(other, next)).json).toEqual({ deviceId: id })
  })
})

describe('entering a code', () => {
  test('gives a new device the whole player, open round included, and the first keeps working', async () => {
    const { id, code } = await player('Recuperada')
    await playDaily(id, 'en', { pick: (i, c) => (i === 0 ? wrongOf(c) : c) })
    await playSurvival(id, 'es', { pick: (i, c) => (i > 2 ? wrongOf(c) : c) })
    const open = (await post('/v1/rounds', { deviceId: id, mode: 'survival', lang: 'en' })).json
    const before = await session(id)
    const missed = (await post('/v1/missed', { deviceId: id })).json

    const other = await newDevice()
    const got = (await use(other, code.toLowerCase())).json
    expect(got).toEqual({ deviceId: id })
    expect((await use(other, code)).json).toEqual(got) // a repeat, after a lost reply
    const after = await session(got.deviceId)
    expect(after).toEqual(before)
    expect(after.current.question).toEqual(open)
    expect(after.me.player.nickname).toBe('Recuperada')
    expect(after.me.daily.status).toBe('completed')
    expect((await post('/v1/missed', { deviceId: got.deviceId })).json).toEqual(missed)
    const again = await post('/v1/daily', { deviceId: got.deviceId, date: await today(id), lang: 'en' })
    expect(again.json.results.missed).toHaveLength(1) // its result, not a second try

    const choice = await correctIdx(open.roundId, 0)
    const [a, b] = await Promise.all([0, 1].map((d) => post('/v1/rounds/answer', { deviceId: id, roundId: open.roundId, idx: 0, choice: (choice + d) % 4 })))
    expect(a.json).toEqual(b.json) // both devices answer: the first counts
  })

  test('a wrong code changes nothing, and too many stop for the day', async () => {
    const { id, code } = await player()
    const other = await newDevice()
    const at = (now: string, c: unknown) => use(other, c, { now })
    for (const c of ['', 'x', 7, null]) expect(await at('2032-01-10T17:00:00Z', c)).toMatchObject({ status: 404, json: { error: 'code-wrong' } })
    for (let i = 0; i < config.limits.codeTriesPerDay; i++) {
      expect(await at('2032-01-10T17:00:00Z', WRONG)).toMatchObject({ status: 404, json: { error: 'code-wrong' } })
    }
    expect(await at('2032-01-10T18:00:00Z', code)).toMatchObject({ status: 429, json: { error: 'code-tries' } })
    expect((await at('2032-01-11T17:00:00Z', WRONG)).status).toBe(404)
    expect((await at('2032-01-11T17:00:00Z', code)).json).toEqual({ deviceId: id })
  })

  test('its own code says so', async () => {
    const { id, code } = await player()
    expect(await use(id, code)).toMatchObject({ status: 409, json: { error: 'code-same' } })
  })
})

describe('a device with progress of its own', () => {
  test('hears what it loses first; then its nickname is free if it has no code', async () => {
    const { id, code } = await player()
    const other = await newDevice()
    await playClassic(other, 'en')
    await post('/v1/nickname', { deviceId: other, name: 'Se Queda Libre' })
    const { me } = await session(other)
    const badges = me.badges.filter((b: any) => b.earned).length
    expect(badges).toBeGreaterThan(0)
    expect((await use(other, code)).json).toEqual({ replaces: { level: me.level.level, badges, nickname: 'Se Queda Libre', groups: 0, hasCode: false } })
    expect(await nameOf(other)).toBe('Se Queda Libre') // asking changed nothing

    expect((await use(other, code, { confirm: true })).json).toEqual({ deviceId: id })
    expect(await nameOf(other)).toBeNull()
    expect((await post('/v1/nickname', { deviceId: id, name: 'Se Queda Libre' })).status).toBe(200)
  })

  test('with its own code it keeps its nickname, and the code brings it back', async () => {
    const [a, b] = [await player('Primera'), await player('Segunda')]
    expect((await use(b.id, a.code)).json.replaces).toMatchObject({ nickname: 'Segunda', hasCode: true })
    expect((await use(b.id, a.code, { confirm: true })).json).toEqual({ deviceId: a.id })
    expect((await use(a.id, b.code, { confirm: true })).json).toEqual({ deviceId: b.id })
    expect(await nameOf(b.id)).toBe('Segunda')
  })

  test('a nickname alone counts as something to lose', async () => {
    const { code } = await player()
    const other = await newDevice()
    await post('/v1/nickname', { deviceId: other, name: 'Solo Apodo' })
    expect((await use(other, code)).json.replaces).toEqual({ level: 1, badges: 0, nickname: 'Solo Apodo', groups: 0, hasCode: false })
  })
})

test('codes never show up in the session, a board or the results', async () => {
  const { id, code } = await player('Discreta')
  const run = await playSurvival(id, 'en')
  const seen = JSON.stringify([await session(id), run, (await post('/v1/board', { deviceId: id, kind: 'survival' })).json])
  expect(seen).not.toContain(code)
  expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM recovery WHERE code = ?').bind(code).first<{ n: number }>())!.n).toBe(1)
})
