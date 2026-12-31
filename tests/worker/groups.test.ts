// Private groups over the API (specs/010-family-groups/contracts/api.md). Public boards are shared by
// every device, so each test has its own dates.
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import { newDevice, playDaily, playSurvival, post, wrongOf } from './helpers.ts'

const noon = (date: string) => `${date}T17:00:00Z`
const NOW = noon('2040-01-10')
const call = (action: string, deviceId: string, body: object = {}, now = NOW) => post(`/v1/groups/${action}`, { deviceId, now, ...body })
const player = async (deviceId: string, now = NOW) => (await post('/v1/session', { deviceId, now })).json.me.player
const board = (deviceId: string, kind: string, now: string, group?: string) => post('/v1/board', { deviceId, kind, now, group })
const names = (b: any) => b.json.rows.map((r: any) => `${r.rank} ${r.name}`)
const daily = async (id: string, now: string, right = 5) => (await playDaily(id, 'en', { now, pick: (i, c) => (i < right ? c : wrongOf(c)) })).results
const error = ({ status, json }: { status: number; json: any }) => [status, json.error]

/** A group whose first member is `manager`; the rest join with its invite. */
async function group(name: string, nicknames: string[], now = NOW, extra: object = {}) {
  const ids = await Promise.all(nicknames.map(() => newDevice()))
  const id = crypto.randomUUID()
  const made = await call('create', ids[0], { id, name, nickname: nicknames[0], ...extra }, now)
  expect(made.status, JSON.stringify(made.json)).toBe(200)
  const code = made.json.group.code as string
  for (const [i, d] of ids.slice(1).entries()) {
    const joined = await call('join', d, { code, nickname: nicknames[i + 1], ...extra }, now)
    expect(joined.status, JSON.stringify(joined.json)).toBe(200)
  }
  return { id, code, ids }
}

describe('creating and joining', () => {
  test('a new player creates one and another joins: both off the public board, and neither sees a device ID', async () => {
    const { id, code, ids } = await group('Familia Sierra', ['Gina', 'Hugo'])
    const { json } = await call('view', ids[1], { id })
    expect(json.group).toEqual({
      id,
      name: 'Familia Sierra',
      code,
      manager: false,
      members: [
        { ref: expect.any(Number), name: 'Gina', you: false, manager: true },
        { ref: expect.any(Number), name: 'Hugo', you: true, manager: false },
      ],
    })
    expect(json.player).toEqual({ nickname: 'Hugo', canJoin: true, public: false, progress: null, groups: [{ id, name: 'Familia Sierra' }] })
    expect(JSON.stringify(json)).not.toContain(ids[0])
    expect(code).toMatch(/^[A-Z0-9]{8}$/)
  })

  test('the invite shows a name and a number, and joins nobody by itself', async () => {
    const { id, code, ids } = await group('Primos', ['Iris'])
    const d = await newDevice()
    expect((await call('invite', d, { code: ` ${code.slice(0, 4)}-${code.slice(4).toLowerCase()}` })).json).toEqual({ name: 'Primos', members: 1, joined: null })
    expect((await player(d)).groups).toEqual([])
    expect((await call('invite', ids[0], { code })).json.joined).toBe(id)
  })

  test('repeats and requests at once make one group and one membership', async () => {
    const d = await newDevice()
    const id = crypto.randomUUID()
    const made = await Promise.all([1, 2, 3].map(() => call('create', d, { id, name: 'Una', nickname: 'Julia' })))
    expect(made.map((m) => m.status)).toEqual([200, 200, 200])
    expect(new Set(made.map((m) => m.json.group.code)).size).toBe(1)
    const e = await newDevice()
    await Promise.all([1, 2].map(() => call('join', e, { code: made[0].json.group.code, nickname: 'Karla' })))
    expect((await call('view', d, { id })).json.group.members).toHaveLength(2)
    // Someone else's ID isn't a way in.
    expect(error(await call('create', await newDevice(), { id, name: 'Una', nickname: 'Intruso' }))).toEqual([409, 'too-many-groups'])
  })

  test('says what is wrong with a name, and keeps a refused player out', async () => {
    const d = await newDevice()
    const make = async (body: object) => error(await call('create', d, { id: crypto.randomUUID(), nickname: 'Lalo', name: 'Bien', ...body }))
    for (const name of ['x', 'y'.repeat(26), '<b>', undefined]) expect(await make({ name })).toEqual([400, 'group-name-invalid'])
    expect(await make({ name: 'Los pendejos' })).toEqual([400, 'group-name-not-allowed'])
    expect(await make({ nickname: undefined })).toEqual([400, 'name-invalid'])
    expect(await make({ nickname: 'put0' })).toEqual([400, 'name-not-allowed'])
    expect(error(await call('create', d, { id: 'mine', name: 'Bien', nickname: 'Lalo' }))).toEqual([400, 'bad-request'])
    expect(await player(d)).toEqual({ nickname: null, canJoin: true, public: false, progress: null, groups: [] })
    await env.DB.prepare("INSERT INTO player (device_id, day, blocked) VALUES (?, 'x', 1)").bind(d).run()
    expect(await make({})).toEqual([403, 'name-blocked'])
  })

  test('limits: groups per player, members per group, and wrong invites per day', async () => {
    const { groups } = config
    const { ids, code } = await group('Lleno', ['Mario'])
    for (let i = 1; i < groups.perPlayer; i++) expect((await call('create', ids[0], { id: crypto.randomUUID(), name: `Grupo ${i}` })).status).toBe(200)
    expect(error(await call('create', ids[0], { id: crypto.randomUUID(), name: 'De mas' }))).toEqual([409, 'too-many-groups'])
    const other = await group('Otro mas', ['Nadia'])
    expect(error(await call('join', ids[0], { code: other.code }))).toEqual([409, 'too-many-groups'])

    const { id } = (await player(ids[0])).groups[0]
    await env.DB.batch(
      Array.from({ length: groups.members - 1 }, (_, i) => [
        env.DB.prepare("INSERT INTO device VALUES (?, 't', 't')").bind(`full-${i}`),
        env.DB.prepare("INSERT INTO group_member (group_id, device_id, joined_at) VALUES (?, ?, 't')").bind(id, `full-${i}`),
      ]).flat(),
    )
    const late = await newDevice()
    expect(error(await call('join', late, { code, nickname: 'Tarde' }))).toEqual([409, 'group-full'])
    expect((await player(late)).nickname).toBeNull()

    for (let i = 0; i < groups.codeTriesPerDay; i++) expect(error(await call('invite', late, { code: 'CCCC-CCCC' }))).toEqual([404, 'invite-wrong'])
    expect(error(await call('invite', late, { code: other.code }))).toEqual([429, 'code-tries'])
    expect((await call('invite', late, { code: other.code }, noon('2040-01-11'))).status).toBe(200)
  })

  test('two people taking the last place at once: only one gets it', async () => {
    const { id, code } = await group('Ultimo lugar', ['Olga'])
    await env.DB.batch(
      Array.from({ length: config.groups.members - 2 }, (_, i) => [
        env.DB.prepare("INSERT INTO device VALUES (?, 't', 't')").bind(`last-${i}`),
        env.DB.prepare("INSERT INTO group_member (group_id, device_id, joined_at) VALUES (?, ?, 't')").bind(id, `last-${i}`),
      ]).flat(),
    )
    const two = [await newDevice(), await newDevice()]
    const res = await Promise.all(two.map((d, i) => call('join', d, { code, nickname: `Prisa ${i}` })))
    expect(res.map((r) => r.status).sort()).toEqual([200, 409])
  })
})

describe('boards', () => {
  test('only members, earlier scores included, with their places in the results', async () => {
    const now = noon('2040-03-07')
    const early = await newDevice()
    await daily(early, now, 5)
    const { id, code, ids } = await group('Tabla', ['Paco', 'Quique'], now)
    await call('join', early, { code, nickname: 'Rosa' }, now)
    expect((await daily(ids[1], now, 2)).board).toEqual({ kind: 'daily', counts: true, rank: null, groups: [{ id, name: 'Tabla', rank: 2 }] })
    expect(names(await board(ids[0], 'daily', now, id))).toEqual(['1 Rosa', '2 Quique'])
    await playSurvival(ids[0], 'en', { now, pick: (_i, c) => wrongOf(c) })
    expect(names(await board(ids[1], 'survival', now, id))).toEqual(['1 Paco'])
    expect((await board(ids[1], 'daily', noon('2040-03-08'), id)).json).toMatchObject({ rows: [], previous: { names: ['Rosa'], score: 950 } })
    await call('leave', early, { id }, now)
    expect(names(await board(ids[0], 'daily', now, id))).toEqual(['1 Quique'])
  })

  test('someone outside gets nothing, the same as for a group that never existed (SC-003)', async () => {
    const { id, code, ids } = await group('Secreto', ['Sofia'])
    const out = await newDevice()
    for (const target of [id, crypto.randomUUID()]) {
      expect(error(await board(out, 'daily', NOW, target))).toEqual([404, 'group-gone'])
      for (const action of ['view', 'rename', 'remove', 'replace']) {
        expect(error(await call(action, out, { id: target, name: 'Mio', ref: 1, code }))).toEqual([404, 'group-gone'])
      }
      for (const action of ['leave', 'delete']) expect((await call(action, out, { id: target })).json.group).toBeNull()
    }
    expect(error(await board(out, 'daily', NOW, null as any))).toEqual([404, 'group-gone'])
    expect((await call('view', ids[0], { id })).json.group).toMatchObject({ name: 'Secreto', code, members: [{ name: 'Sofia' }] })
  })
})

describe('the public board (SC-004)', () => {
  test('a private player is never on it, wins it or is counted; turning it on and off works at once', async () => {
    const [day, next] = [noon('2040-05-09'), noon('2040-05-10')]
    const { id, ids } = await group('Privados', ['Tere', 'Uriel'], day)
    const viewer = await newDevice()
    await daily(ids[0], day, 5)
    await daily(ids[1], day, 4)
    expect(names(await board(viewer, 'daily', day))).toEqual([])
    await post('/v1/nickname/public', { deviceId: ids[1], public: true, now: day })
    expect(names(await board(viewer, 'daily', day))).toEqual(['1 Uriel'])
    expect(names(await board(viewer, 'daily', next))).toEqual([])
    expect((await board(viewer, 'daily', next)).json.previous.names).toEqual(['Uriel'])
    // One public player isn't enough for the badge, whoever else played in private.
    for (const d of ids) expect((await post('/v1/session', { deviceId: d, now: next })).json.me.unannounced).not.toContain('blockbuster')

    const off = await post('/v1/nickname/public', { deviceId: ids[1], public: false, now: next })
    expect(off.json).toMatchObject({ nickname: 'Uriel', public: false })
    expect((await board(viewer, 'daily', next)).json.previous).toBeNull()
    expect(names(await board(ids[0], 'daily', day, id))).toEqual(['1 Tere', '2 Uriel'])
  })

  test('going public after a board closed does not win it', async () => {
    const [day, next] = [noon('2040-06-12'), noon('2040-06-13')]
    const { ids } = await group('Tarde', ['Vero'], day)
    await daily(ids[0], day, 5)
    await post('/v1/nickname/public', { deviceId: ids[0], public: true, now: next })
    expect((await board(ids[0], 'daily', next)).json.previous).toBeNull()
  })

  test('the ticked box, and a player who was already public, stay on it', async () => {
    const { ids } = await group('Publicos', ['Wendy'], NOW, { public: true })
    expect(await player(ids[0])).toMatchObject({ public: true })
    const old = await newDevice()
    await post('/v1/nickname', { deviceId: old, name: 'Ximena', now: NOW })
    await call('create', old, { id: crypto.randomUUID(), name: 'Nuevo', public: false })
    expect(await player(old)).toMatchObject({ nickname: 'Ximena', public: true })
    // Changing a private player's nickname doesn't make them public.
    const { ids: [priv] } = await group('Cambio', ['Yola'])
    await post('/v1/nickname', { deviceId: priv, name: 'Yola 2', public: true, now: NOW })
    expect(await player(priv)).toMatchObject({ nickname: 'Yola 2', public: false })
  })

  test('leaving the leaderboards keeps the nickname only while a group needs it', async () => {
    const { id, ids } = await group('Salida', ['Zeta'], NOW, { public: true })
    expect((await post('/v1/nickname/leave', { deviceId: ids[0], now: NOW })).json).toMatchObject({ nickname: 'Zeta', public: false, groups: [{ id }] })
    await call('delete', ids[0], { id })
    expect(await player(ids[0])).toMatchObject({ nickname: 'Zeta', groups: [] })
    expect((await post('/v1/nickname/leave', { deviceId: ids[0], now: NOW })).json).toMatchObject({ nickname: null, public: false })
    // From here a plain join is public again, as before groups.
    expect((await post('/v1/nickname', { deviceId: ids[0], name: 'Zeta', now: NOW })).json.public).toBe(true)
  })
})

describe('managing', () => {
  test('only the manager can: members are refused and nothing changes', async () => {
    const { id, code, ids } = await group('Mando', ['Abril', 'Boris', 'Clara'])
    const before = (await call('view', ids[1], { id })).json.group
    for (const action of ['rename', 'remove', 'replace', 'delete']) {
      expect(error(await call(action, ids[1], { id, name: 'Mio', ref: before.members[2].ref, code })), action).toEqual([403, 'not-manager'])
    }
    expect((await call('view', ids[1], { id })).json.group).toEqual(before)
    expect((await call('rename', ids[0], { id, name: 'Mando Nuevo' })).json.group.name).toBe('Mando Nuevo')
    expect(error(await call('rename', ids[0], { id, name: 'x' }))).toEqual([400, 'group-name-invalid'])
    expect((await player(ids[2])).groups).toEqual([{ id, name: 'Mando Nuevo' }])
  })

  test('removing someone changes the invite once, however many times it is sent', async () => {
    const { id, code, ids } = await group('Saca', ['Dora', 'Erik'])
    const { ref } = (await call('view', ids[0], { id })).json.group.members[1]
    const first = (await call('remove', ids[0], { id, ref })).json.group
    expect(first.members).toHaveLength(1)
    expect(first.code).not.toBe(code)
    expect((await call('remove', ids[0], { id, ref })).json.group.code).toBe(first.code)
    expect(error(await call('join', ids[1], { code }))).toEqual([404, 'invite-wrong'])
    expect(error(await call('view', ids[1], { id }))).toEqual([404, 'group-gone'])
    expect(await player(ids[1])).toMatchObject({ nickname: 'Erik' })
    // Not oneself, nor a member of another group.
    expect((await call('remove', ids[0], { id, ref: first.members[0].ref })).status).toBe(400)
    const other = await group('Ajeno', ['Fabi', 'Gael'])
    const theirs = (await call('view', other.ids[0], { id: other.id })).json.group.members[1].ref
    await call('remove', ids[0], { id, ref: theirs })
    expect((await call('view', other.ids[0], { id: other.id })).json.group.members).toHaveLength(2)
  })

  test('replacing the invite is safe to repeat, and everyone stays', async () => {
    const { id, code, ids } = await group('Cambia', ['Hilda', 'Ivan'])
    const next = (await call('replace', ids[0], { id, code })).json.group
    expect(next.code).not.toBe(code)
    expect((await call('replace', ids[0], { id, code })).json.group.code).toBe(next.code)
    expect(next.members).toHaveLength(2)
    expect(error(await call('invite', await newDevice(), { code }))).toEqual([404, 'invite-wrong'])
  })

  test('the longest-standing member takes over, coming back goes last, and the last one out ends it', async () => {
    const { id, code, ids } = await group('Relevo', ['Jose', 'Kena', 'Luis'])
    const manager = async () => (await call('view', ids[2], { id })).json.group.members.find((m: any) => m.manager).name
    await call('leave', ids[0], { id })
    expect((await call('leave', ids[0], { id })).json).toMatchObject({ group: null, player: { nickname: 'Jose', groups: [] } })
    expect(await manager()).toBe('Kena')
    await call('join', ids[0], { code })
    expect(await manager()).toBe('Kena')
    for (const d of [ids[1], ids[0], ids[2]]) await call('leave', d, { id })
    expect(error(await call('invite', ids[0], { code }))).toEqual([404, 'invite-wrong'])
    expect(await env.DB.prepare('SELECT * FROM player_group WHERE id = ?').bind(id).first()).toBeNull()
  })
})

test('a recovery brings the groups along; progress nobody can return to leaves its own', async () => {
  const { id, ids } = await group('Viaja', ['Mina'])
  await playSurvival(ids[0], 'en', { now: NOW, pick: (_i, c) => wrongOf(c) })
  const { code } = (await post('/v1/recovery', { deviceId: ids[0] })).json
  const lost = await group('Se pierde', ['Nico', 'Omar'])
  const ask = await post('/v1/recovery/use', { deviceId: lost.ids[0], code, now: NOW })
  expect(ask.json.replaces).toMatchObject({ nickname: 'Nico', groups: 1, hasCode: false })
  expect(await player(lost.ids[0])).toMatchObject({ groups: [{ id: lost.id }] })
  const { deviceId } = (await post('/v1/recovery/use', { deviceId: lost.ids[0], code, confirm: true, now: NOW })).json
  expect(await player(deviceId)).toMatchObject({ nickname: 'Mina', groups: [{ id }] })
  expect((await call('view', lost.ids[1], { id: lost.id })).json.group.members).toEqual([expect.objectContaining({ name: 'Omar', manager: true })])
  expect(await player(lost.ids[0])).toMatchObject({ nickname: null, groups: [] })
})
