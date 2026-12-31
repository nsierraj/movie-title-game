// Leaderboards and nicknames over the API (specs/004-leaderboards/contracts/api.md). Boards are shared
// by every device, so each test has its own months.
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import { newDevice, playClassic, playDaily, playSurvival, post, wrongOf } from './helpers.ts'

const BADGE = 'blockbuster'
const noon = (date: string) => `${date}T17:00:00Z`
const join = (deviceId: string, name: string, now: string) => post('/v1/nickname', { deviceId, name, now })
const leave = (deviceId: string, now: string) => post('/v1/nickname/leave', { deviceId, now })
const board = async (deviceId: string, kind: 'daily' | 'survival', now: string, from?: number) =>
  (await post('/v1/board', { deviceId, kind, now, from })).json
const session = async (deviceId: string, now: string) => (await post('/v1/session', { deviceId, now })).json
const list = (b: any) => b.rows.map((r: any) => `${r.rank} ${r.name} ${r.score}`)
/** Right on the first `n` questions, wrong after. */
const firstRight = (n: number) => (i: number, c: number) => (i < n ? c : wrongOf(c))

/** Give a round this total answer time. */
const setTime = (roundId: string, ms: number) =>
  env.DB.prepare('UPDATE answer SET ms = CASE idx WHEN 0 THEN ? ELSE 0 END WHERE round_id = ?').bind(ms, roundId).run()

async function player(name: string, now: string): Promise<string> {
  const id = await newDevice()
  expect((await join(id, name, now)).json).toEqual({ nickname: name, canJoin: true, public: true, progress: null, groups: [] })
  return id
}
async function daily(id: string, now: string, right = 5, ms = 1000) {
  const { results } = await playDaily(id, 'en', { now, pick: firstRight(right) })
  await setTime(results.roundId, ms)
  return results
}
async function survival(id: string, now: string, right: number, ms = 1000) {
  const { results } = await playSurvival(id, 'en', { now, pick: firstRight(right) })
  await setTime(results.roundId, ms)
  return results
}

describe('joining', () => {
  test('a score earned before joining counts at once, and later results show the rank', async () => {
    const now = noon('2030-01-08')
    const [a, b] = [await newDevice(), await newDevice()]
    expect((await daily(a, now, 5)).board).toEqual({ kind: 'daily', counts: true, rank: null, groups: [] })
    await survival(a, now, 1)
    expect((await board(a, 'daily', now)).rows).toEqual([])
    await join(a, 'Ana', now)
    expect(list(await board(a, 'daily', now))).toEqual(['1 Ana 950'])
    expect((await board(a, 'survival', now)).rows).toHaveLength(1)
    await join(b, 'Beto', now)
    expect((await daily(b, now, 1)).board).toEqual({ kind: 'daily', counts: true, rank: 2, groups: [] })
    expect((await session(a, now)).me.player).toEqual({ nickname: 'Ana', canJoin: true, public: true, progress: null, groups: [] })
  })

  test('says which thing is wrong with a nickname', async () => {
    const now = noon('2030-01-08')
    await player('Peña', now)
    const id = await newDevice()
    const refused = async (name: unknown) => {
      const { status, json } = await post('/v1/nickname', { deviceId: id, name, now })
      return [status, json.error]
    }
    for (const bad of ['a', 'x'.repeat(16), '<b>', '', undefined, 7]) expect(await refused(bad), String(bad)).toEqual([400, 'name-invalid'])
    expect(await refused('P u t 0')).toEqual([400, 'name-not-allowed'])
    for (const taken of ['Peña', 'PENA', 'p.e.n.a', 'pe ña']) expect(await refused(taken), taken).toEqual([409, 'name-taken'])
    expect((await session(id, now)).me.player.nickname).toBeNull()
  })

  test('two devices asking for one nickname at once: only one gets it', async () => {
    const now = noon('2030-01-08')
    const ids = await Promise.all([1, 2, 3].map(() => newDevice()))
    const statuses = (await Promise.all(ids.map((id) => join(id, 'Dupla', now)))).map((r) => r.status).sort()
    expect(statuses).toEqual([200, 409, 409])
  })

  test('repeats are safe, and changes stop at the daily limit', async () => {
    const now = noon('2030-01-09')
    const id = await player('Uno', now)
    await Promise.all([join(id, 'Uno', now), join(id, 'Uno', now)])
    for (let i = 1; i <= config.nickname.changesPerDay; i++) expect((await join(id, `Uno ${i}`, now)).status).toBe(200)
    expect(await join(id, 'Uno mas', now)).toMatchObject({ status: 429, json: { error: 'name-changes' } })
    await leave(id, now)
    expect((await join(id, 'Uno mas', now)).status).toBe(429)
    expect((await join(id, 'Uno mas', noon('2030-01-10'))).status).toBe(200)
  })

  test('a blocked device keeps playing but cannot join', async () => {
    const now = noon('2030-01-09')
    const id = await player('Bloqueo', now)
    await env.DB.prepare('UPDATE player SET name = NULL, key = NULL, joined_at = NULL, blocked = 1 WHERE device_id = ?').bind(id).run()
    expect(await join(id, 'Otro', now)).toMatchObject({ status: 403, json: { error: 'name-blocked' } })
    expect((await session(id, now)).me.player).toEqual({ nickname: null, canJoin: false, public: false, progress: null, groups: [] })
    expect((await daily(id, now)).score).toBe(950)
  })
})

describe('the boards', () => {
  test('order: score, then time; exact ties share a rank', async () => {
    const now = noon('2030-04-10')
    const [a, b, c, d] = [await player('Alba', now), await player('Bruno', now), await player('Celia', now), await player('Dario', now)]
    await daily(a, now, 5, 9000)
    await daily(b, now, 5, 8000)
    await daily(c, now, 2, 5)
    await daily(d, now, 5, 9000)
    const view = await board(a, 'daily', now)
    expect(list(view).slice(0, 3)).toEqual(['1 Bruno 950', '2 Alba 950', '2 Dario 950'])
    expect(view.rows[3]).toMatchObject({ rank: 4, name: 'Celia' })
    expect(view.rows.map((r: any) => r.you)).toEqual([false, true, false, false])
    expect(view.you).toEqual({ rank: 2, score: 950, ms: 9000 })
    expect(view).toMatchObject({ period: '2030-04-10', closesAt: '2030-04-11T04:00:00.000Z', more: false, best: null, previous: null })
  })

  test('Survival lists each player once, with the best run of the week, beside the personal best', async () => {
    const id = await player('Racha', noon('2030-06-03')) // a Monday
    await survival(id, noon('2030-06-02'), 6) // the week before
    await survival(id, noon('2030-06-04'), 2)
    const best = await survival(id, noon('2030-06-05'), 4)
    const { results: classic } = await playClassic(id, 'en', { now: noon('2030-06-05') })
    expect(classic.board).toBeNull()
    const view = await board(id, 'survival', noon('2030-06-09')) // Sunday
    expect(list(view)).toEqual([`1 Racha ${best.score}`])
    expect(view.best).toBeGreaterThan(best.score)
    expect(view).toMatchObject({ period: '2030-06-03', closesAt: '2030-06-10T04:00:00.000Z' })
    expect((await board(id, 'survival', noon('2030-06-10'))).rows).toEqual([])
  })

  test('200 players load in parts, all of them reachable, and no response holds a device ID', async () => {
    const now = noon('2030-08-07')
    const viewer = await newDevice()
    const ids = Array.from({ length: 200 }, (_, i) => `load-${String(i).padStart(3, '0')}`)
    await env.DB.batch(
      ids.flatMap((id, i) => [
        env.DB.prepare('INSERT INTO device VALUES (?, ?, ?)').bind(id, now, now),
        env.DB.prepare("INSERT INTO player (device_id, name, key, joined_at, day) VALUES (?, ?, ?, ?, '2030-08-07')").bind(id, `Jugador ${i}`, `jugador${i}`, now),
        env.DB.prepare(
          "INSERT INTO round (id, device_id, mode, start_lang, status, config_version, started_at, day, daily_date, score) VALUES (?, ?, 'classic', 'en', 'finished', 4, ?, '2030-08-07', '2030-08-07', ?)",
        ).bind(`r-${id}`, id, now, i),
      ]),
    )
    const first = await board(viewer, 'daily', now)
    const second = await board(viewer, 'daily', now, first.rows.length)
    expect([first.rows.length, first.more, second.rows.length, second.more]).toEqual([100, true, 100, false])
    expect([...first.rows, ...second.rows].map((r: any) => r.rank)).toEqual(ids.map((_, i) => i + 1))
    expect(Object.keys(first).sort()).toEqual(['best', 'closesAt', 'kind', 'more', 'period', 'previous', 'rows', 'you'])
    for (const row of first.rows) expect(Object.keys(row).sort()).toEqual(['ms', 'name', 'rank', 'score', 'you'])
    expect(JSON.stringify([first, second])).not.toContain('load-')
  })

  test('nothing in a request can set a score, time, rank or another player', async () => {
    const now = noon('2030-08-14')
    const [a, b] = [await player('Honesta', now), await player('Rival', now)]
    await daily(b, now, 5)
    await post('/v1/nickname', { deviceId: a, name: 'Honesta 2', score: 9999, ms: 0, rank: 1, joinedAt: 'x', now })
    await post('/v1/board', { deviceId: a, kind: 'daily', rows: [{ name: 'Honesta', score: 9999 }], now })
    expect(list(await board(a, 'daily', now))).toEqual(['1 Rival 950'])
  })

  test('refuses an unknown board or part', async () => {
    const deviceId = await newDevice()
    for (const body of [{ kind: 'classic' }, {}, { kind: 'daily', from: -1 }, { kind: 'daily', from: 'x' }]) {
      expect((await post('/v1/board', { deviceId, ...body })).status).toBe(400)
    }
  })
})

describe('closing', () => {
  test('a daily counts one second before midnight and not one second after', async () => {
    const [before, after] = ['2030-10-02T03:59:59Z', '2030-10-02T04:00:01Z'] // around the end of October 1
    const [a, b] = [await player('A tiempo', before), await player('Tarde', before)]
    await daily(a, before, 1)
    let q = (await post('/v1/daily', { deviceId: b, date: '2030-10-01', lang: 'en', now: before })).json.question
    let results: any
    while (!results) {
      await post('/v1/rounds/answer', { deviceId: b, roundId: q.roundId, idx: q.idx, choice: 0, now: after })
      const n = (await post('/v1/rounds/next', { deviceId: b, roundId: q.roundId, idx: q.idx, now: after })).json
      if (n.results) results = n.results
      else q = n.question
    }
    expect(results.board).toEqual({ kind: 'daily', counts: false, rank: null, groups: [] })
    expect(results.xp).toBeGreaterThanOrEqual(config.xp.dailyBonus)
    const view = await board(a, 'daily', after)
    expect(view.rows).toEqual([])
    expect(view.previous.names).toEqual(['A tiempo'])
  })

  test('a Survival run counts for the week it ends in', async () => {
    const [sunday, monday] = ['2030-12-02T04:30:00Z', '2030-12-02T05:30:00Z'] // 11:30 PM and 12:30 AM
    const id = await player('Cruza', sunday)
    let q = (await post('/v1/rounds', { deviceId: id, mode: 'survival', lang: 'en', now: sunday })).json
    let results: any
    while (!results) {
      await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: q.idx, choice: 0, now: monday })
      const n = (await post('/v1/rounds/next', { deviceId: id, roundId: q.roundId, idx: q.idx, now: monday })).json
      if (n.results) results = n.results
      else q = n.question
    }
    expect(results.board).toEqual({ kind: 'survival', counts: true, rank: 1, groups: [] })
    expect(await board(id, 'survival', monday)).toMatchObject({ period: '2030-12-02', previous: null })
  })

  test('closing times follow both daylight saving changes and the new year', async () => {
    const id = await newDevice()
    const closes = async (kind: 'daily' | 'survival', now: string) => (await board(id, kind, now)).closesAt
    expect(await closes('daily', noon('2031-03-08'))).toBe('2031-03-09T05:00:00.000Z')
    expect(await closes('daily', noon('2031-03-09'))).toBe('2031-03-10T04:00:00.000Z') // 23 hours
    expect(await closes('survival', noon('2031-03-05'))).toBe('2031-03-10T04:00:00.000Z')
    expect(await closes('daily', noon('2031-11-02'))).toBe('2031-11-03T05:00:00.000Z') // 25 hours
    expect(await closes('survival', noon('2031-12-31'))).toBe('2032-01-05T05:00:00.000Z')
  })
})

describe('Taquillazo', () => {
  const unannounced = async (id: string, now: string) => (await session(id, now)).me.unannounced

  test('goes to the final leader once the board closes, and is announced once', async () => {
    const [day, next] = [noon('2032-02-10'), noon('2032-02-11')]
    const [first, passed] = [await player('Final', day), await player('Alcanzada', day)]
    await daily(passed, day, 3)
    expect(await unannounced(passed, day)).toEqual([])
    await daily(first, day, 5)
    expect(await unannounced(first, day)).toEqual([])
    expect(await unannounced(passed, next)).toEqual([])
    expect(await unannounced(first, next)).toEqual([BADGE])
    await post('/v1/me/announced', { deviceId: first, badges: [BADGE], now: next })
    // Winning again says nothing new.
    await daily(first, next, 5)
    await daily(passed, next, 1)
    expect(await unannounced(first, noon('2032-02-12'))).toEqual([])
    expect((await board(passed, 'daily', next)).previous).toEqual({ names: ['Final'], score: 950 })
  })

  test('needs 2 players; an exact tie rewards both; requests at once record one result', async () => {
    const [d1, d2, d3] = [noon('2032-04-13'), noon('2032-04-14'), noon('2032-04-15')]
    const [a, b] = [await player('Gemela', d1), await player('Gemelo', d1)]
    await daily(a, d1, 5)
    expect(await unannounced(a, d2)).toEqual([])
    expect((await board(b, 'daily', d2)).previous.names).toEqual(['Gemela'])
    await daily(a, d2, 5, 777)
    await daily(b, d2, 5, 777)
    const seen = await Promise.all([a, b, a, b].map((id) => unannounced(id, d3)))
    expect(seen).toEqual(Array(4).fill([BADGE]))
    expect((await board(a, 'daily', d3)).previous).toEqual({ names: ['Gemela', 'Gemelo'], score: 950 })
    const [{ n }] = (await env.DB.prepare("SELECT COUNT(*) AS n FROM board WHERE kind = 'daily' AND period = '2032-04-14'").all<any>()).results
    expect(n).toBe(1)
  })

  test('the Survival week awards it too', async () => {
    const id = await player('Semanal', noon('2032-06-09'))
    await survival(id, noon('2032-06-09'), 5)
    await survival(await player('Segunda', noon('2032-06-09')), noon('2032-06-10'), 0)
    expect(await unannounced(id, noon('2032-06-13'))).toEqual([]) // Sunday
    expect(await unannounced(id, noon('2032-06-14'))).toEqual([BADGE])
  })

  test('joining after a board closed wins nothing, so boards from before the release award nothing', async () => {
    const [day, next] = [noon('2032-08-10'), noon('2032-08-11')]
    const ids = [await newDevice(), await newDevice()]
    for (const id of ids) await daily(id, day, 5)
    await join(ids[0], 'Despues', next)
    await join(ids[1], 'Despues 2', next)
    expect(await unannounced(ids[0], next)).toEqual([])
    expect((await board(ids[0], 'daily', next)).previous).toBeNull()
  })

  test('leaving before closing passes first place on; leaving after keeps the badge', async () => {
    const [day, next] = [noon('2032-10-12'), noon('2032-10-13')]
    const [a, b, c] = [await player('Se va', day), await player('Hereda', day), await player('Tercera', day)]
    await daily(a, day, 5)
    await daily(b, day, 4)
    await daily(c, day, 1)
    await leave(a, day)
    await leave(b, next) // the first request after closing: the result is recorded before the name goes
    expect(await unannounced(a, next)).toEqual([])
    expect(await unannounced(b, next)).toEqual([BADGE])
    expect((await board(c, 'daily', next)).previous).toBeNull()
  })
})

describe('changing and leaving', () => {
  test('a new name shows at once and frees the old one; leaving keeps all progress', async () => {
    const now = noon('2033-01-12')
    const [a, b] = [await player('Vieja', now), await newDevice()]
    await daily(a, now, 5)
    await join(a, 'Nueva', now)
    expect(list(await board(b, 'daily', now))).toEqual(['1 Nueva 950'])
    expect((await join(b, 'Vieja', now)).status).toBe(200)
    const { player: _p, ...before } = (await session(a, now)).me
    await leave(a, now)
    await leave(a, now)
    expect((await board(b, 'daily', now)).rows).toEqual([])
    const { player: after, ...rest } = (await session(a, now)).me
    expect(after).toEqual({ nickname: null, canJoin: true, public: false, progress: null, groups: [] })
    expect(rest).toEqual(before)
    await join(a, 'Vuelve', now)
    expect(list(await board(b, 'daily', now))).toEqual(['1 Vuelve 950'])
  })
})
