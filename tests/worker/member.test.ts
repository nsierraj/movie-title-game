// Progress in private groups (specs/014-group-progress/contracts/api.md).
import { expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import { newDevice, playClassic, playDaily, playSurvival, post, wrongOf } from './helpers.ts'

const NOW = '2041-01-10T17:00:00Z'
const call = (action: string, deviceId: string, body: object = {}) => post(`/v1/groups/${action}`, { deviceId, now: NOW, ...body })
const share = (deviceId: string, show: unknown) => post('/v1/progress/share', { deviceId, show, now: NOW })
const me = async (deviceId: string) => (await post('/v1/session', { deviceId, now: NOW })).json.me
const error = ({ status, json }: { status: number; json: any }) => [status, json.error]

/** Two people in a group. `told`: their pages said what the group sees. */
async function pair(name: string, nicknames: [string, string], told?: boolean) {
  const ids = [await newDevice(), await newDevice()]
  const id = crypto.randomUUID()
  const { json } = await call('create', ids[0], { id, name, nickname: nicknames[0], told })
  await call('join', ids[1], { code: json.group.code, nickname: nicknames[1], told })
  const refs = (await call('view', ids[0], { id })).json.group.members.map((m: any) => m.ref) as number[]
  return { id, ids, refs, code: json.group.code as string }
}

test('a member sees level, bests, streak and earned badges, the same as the player does, and nothing else (FR-002)', async () => {
  const { id, ids, refs } = await pair('Ven', ['Ada', 'Beto'], true)
  await playClassic(ids[1], 'en', { now: NOW })
  await playSurvival(ids[1], 'es', { now: NOW, pick: (i, c) => (i < 2 ? c : wrongOf(c)) })
  await playDaily(ids[1], 'en', { now: NOW })
  const { status, json } = await call('member', ids[0], { id, ref: refs[1] })
  expect(status).toBe(200)
  const own = await me(ids[1])
  expect(json).toEqual({
    name: 'Beto',
    shared: true,
    progress: { level: own.level, best: own.best, streak: 1, badges: own.badges.filter((b: any) => b.earned).map((b: any) => b.id) },
  })
  expect(json.progress.badges).toContain('opening-night')
  expect(json.progress.badges.length).toBeLessThan(config.badges.length)
  expect(JSON.stringify(json)).not.toContain(ids[1])
})

test('nobody else gets it: outsiders, former members, or members of another group (SC-001)', async () => {
  const { id, ids, refs } = await pair('Solo aqui', ['Caro', 'Dani'], true)
  const other = await pair('Otro lado', ['Elsa', 'Fito'], true)
  for (const d of [await newDevice(), other.ids[0]]) expect(error(await call('member', d, { id, ref: refs[1] }))).toEqual([404, 'group-gone'])
  // A ref from another group doesn't work through one's own.
  for (const ref of [refs[1], 999999, '1', null, undefined]) expect(error(await call('member', other.ids[0], { id: other.id, ref }))).toEqual([404, 'member-gone'])
  await call('leave', ids[0], { id })
  expect(error(await call('member', ids[0], { id, ref: refs[1] }))).toEqual([404, 'group-gone'])
  expect(error(await call('member', ids[1], { id, ref: refs[0] }))).toEqual([404, 'member-gone'])
})

test('nothing is shared until the player is told, then as they choose, for every group (FR-003, FR-004)', async () => {
  const { id, ids, refs } = await pair('Avisa', ['Gabo', 'Hebe'])
  const seen = async () => (await call('member', ids[0], { id, ref: refs[1] })).json
  expect((await me(ids[1])).player.progress).toBeNull()
  expect(await seen()).toEqual({ name: 'Hebe', shared: null, progress: null })
  expect((await share(ids[1], true)).json).toMatchObject({ nickname: 'Hebe', progress: true, groups: [{ id }] })
  expect(await seen()).toMatchObject({ shared: true, progress: { streak: 0, badges: [] } })
  expect((await share(ids[1], false)).json.progress).toBe(false)
  expect(await seen()).toEqual({ name: 'Hebe', shared: false, progress: null })
  // Joining another group doesn't undo that.
  const more = await call('create', ids[1], { id: crypto.randomUUID(), name: 'Otra', told: true })
  expect(more.json.player.progress).toBe(false)
  expect(error(await share(ids[1], 'yes'))).toEqual([400, 'bad-request'])
})

test('only a form that said so turns sharing on', async () => {
  const told = await pair('Con aviso', ['Ines', 'Jaime'], true)
  for (const d of told.ids) expect((await me(d)).player.progress).toBe(true)
  // Opening an invite to a group one is already in says nothing.
  const quiet = await pair('Sin aviso', ['Kiko', 'Lola'])
  for (const d of quiet.ids) expect((await me(d)).player.progress).toBeNull()
})

test("a group's board says who each row is; the public one never does", async () => {
  const { id, ids, refs } = await pair('Filas', ['Memo', 'Nora'], true)
  await post('/v1/nickname/public', { deviceId: ids[1], public: true, now: NOW })
  await playSurvival(ids[1], 'en', { now: NOW, pick: (_i, c) => wrongOf(c) })
  const board = async (group?: string) => (await post('/v1/board', { deviceId: ids[0], kind: 'survival', now: NOW, group })).json.rows.find((r: any) => r.name === 'Nora')
  expect(await board(id)).toMatchObject({ ref: refs[1], you: false })
  expect(await board()).not.toHaveProperty('ref')
})
