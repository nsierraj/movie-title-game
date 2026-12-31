// The owner's SQL (contracts/owner-tools.md), run as the exact text the script hands to wrangler.
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import {
  confirmSql,
  dailyDatesSql,
  dailyRegularsSql,
  deleteDeviceSql,
  deleteGroupSql,
  deviceSql,
  dismissSql,
  exitTestSql,
  groupMembersSql,
  groupsSql,
  joinedSql,
  nicknameSql,
  nicknamesSql,
  FILM_CRITIC,
  openReportsSql,
  playerSql,
  removeMemberSql,
  removeNicknameSql,
  renameGroupSql,
  reportSql,
  unblockSql,
} from '../../scripts/owner-sql.ts'
import { newDevice, playClassic, playDaily, post } from './helpers.ts'

const db = env.DB
/** Run each statement in order; return the last one's rows. */
async function run(sql: string | string[]): Promise<any[]> {
  let rows: any[] = []
  for (const s of [sql].flat()) rows = (await db.prepare(s).all<any>()).results
  return rows
}
const awards = async (deviceId: string) =>
  (await db.prepare('SELECT * FROM badge_award WHERE device_id = ? AND badge_id = ?').bind(deviceId, FILM_CRITIC).all<any>()).results
const addReport = (id: string, deviceId: string, movie = 'die-hard-1988') =>
  db.prepare("INSERT INTO report (id, device_id, movie_id, start_lang, created_at) VALUES (?, ?, ?, 'en', '2026-12-28T12:00:00Z')").bind(id, deviceId, movie).run()

test('the badge confirm awards is the one config gives for a confirmed report', () => {
  expect(config.badges.find((b) => b.rule === 'reportConfirmed')?.id).toBe(FILM_CRITIC)
})

describe('reports', () => {
  test('lists open reports with how many devices reported the movie, and no device ID', async () => {
    const [a, b] = [await newDevice(), await newDevice()]
    await addReport('listed01', a, 'jaws-1975')
    await addReport('listed02', b, 'jaws-1975')
    await run(dismissSql('listed02'))
    const rows = await run(openReportsSql())
    expect(rows.find((r) => r.id === 'listed01')).toEqual({
      id: 'listed01',
      movie_id: 'jaws-1975',
      start_lang: 'en',
      created_at: '2026-12-28T12:00:00Z',
      devices: 2,
    })
    expect(rows.some((r) => r.id === 'listed02')).toBe(false)
  })
})

describe('confirm and dismiss', () => {
  test('confirm resolves the report and awards Film Critic once, for the next visit', async () => {
    const id = await newDevice()
    await addReport('confirm1', id)
    await addReport('confirm2', id, 'jaws-1975')
    await run(confirmSql('confirm1'))
    const [report] = await run(reportSql('confirm1'))
    expect(report.status).toBe('confirmed')
    expect(Math.abs(Date.now() - Date.parse(report.resolved_at))).toBeLessThan(60_000)
    expect(await awards(id)).toMatchObject([{ announced: 0, round_id: null }])
    const { me } = (await post('/v1/session', { deviceId: id })).json
    expect(me.unannounced).toEqual([FILM_CRITIC])

    await post('/v1/me/announced', { deviceId: id, badges: [FILM_CRITIC] })
    await run(confirmSql('confirm2'))
    await run(confirmSql('confirm1')) // a repeat
    expect(await awards(id)).toMatchObject([{ announced: 1 }])
    expect(await run(reportSql('confirm1'))).toEqual([report])
  })

  test('dismiss awards nothing, and a resolved report stays as it is', async () => {
    const id = await newDevice()
    await addReport('dismiss1', id)
    await run(dismissSql('dismiss1'))
    const [report] = await run(reportSql('dismiss1'))
    expect(report.status).toBe('dismissed')
    expect(report.resolved_at).not.toBeNull()
    await run(confirmSql('dismiss1'))
    expect(await run(reportSql('dismiss1'))).toEqual([report])
    expect(await awards(id)).toEqual([])
  })
})

test('delete-device leaves nothing of that device in any table, and other devices alone', async () => {
  const [gone, kept] = [await newDevice(), await newDevice()]
  for (const id of [gone, kept]) {
    await playClassic(id, 'en', { seed: 1 })
    await playDaily(id, 'en')
    await addReport(`del-${id.slice(0, 8)}`, id)
    await post('/v1/nickname', { deviceId: id, name: id.slice(0, 8) })
    await db.prepare("INSERT INTO board_winner VALUES ('daily', '2020-01-01', ?, 1, 1)").bind(id).run()
    await post('/v1/recovery', { deviceId: id })
    await post('/v1/recovery/use', { deviceId: id, code: 'CCCC-CCCC-CCCC' })
    await post('/v1/groups/create', { deviceId: id, id: crypto.randomUUID(), name: 'Familia' })
    await post('/v1/groups/invite', { deviceId: id, code: 'CCCC-CCCC' })
  }
  const tables = (await run("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'd1_%' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf%' ESCAPE '\\'")).map((t) => t.name)
    // The day's shared challenge, the list of closed boards and a group's name hold nothing about a device.
    .filter((t) => !t.startsWith('daily_') && t !== 'board' && t !== 'player_group')
  expect(tables.length).toBe(15)
  const count = async (id: string) => {
    const counts: Record<string, number> = {}
    for (const t of tables) {
      const where =
        t === 'device' ? 'id = ?' : t === 'answer' || t === 'round_question' ? 'round_id IN (SELECT value FROM json_each(?))' : 'device_id = ?'
      const arg = where.includes('json_each') ? JSON.stringify(rounds[id]) : id
      counts[t] = (await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${where}`).bind(arg).first<{ n: number }>())!.n
    }
    return counts
  }
  const rounds: Record<string, string[]> = {}
  for (const id of [gone, kept]) {
    rounds[id] = (await db.prepare('SELECT id FROM round WHERE device_id = ?').bind(id).all<any>()).results.map((r) => r.id)
  }
  const before = await count(kept)
  expect(Object.values(await count(gone)).every((n) => n > 0)).toBe(true)
  expect(await run(deviceSql(gone))).toMatchObject([{ rounds: 2, reports: 1 }])

  await run(deleteDeviceSql(gone))
  expect(Object.values(await count(gone)).every((n) => n === 0)).toBe(true)
  expect(await count(kept)).toEqual(before)
  expect(await run(deviceSql(gone))).toEqual([])
})

describe('exit-test', () => {
  const play = (id: string, day: string, mode = 'classic', daily: string | null = null, status = 'finished') =>
    db
      .prepare("INSERT INTO round (id, device_id, mode, start_lang, status, config_version, started_at, day, daily_date, correct) VALUES (?, ?, ?, 'en', ?, 3, ?, ?, ?, 4)")
      .bind(crypto.randomUUID(), id, mode, status, day, day, daily)
      .run()

  test('counts distinct days per device in the 14 days from --since', async () => {
    const [two, one, outside, own] = await Promise.all([newDevice(), newDevice(), newDevice(), newDevice()])
    await play(two, '2030-03-01')
    await play(two, '2030-03-14') // day 14, the last one that counts
    await play(one, '2030-03-05')
    await play(one, '2030-03-05', 'survival') // same day, other mode
    await play(one, '2030-03-05', 'classic', '2030-03-05') // and the daily
    await play(one, '2030-03-06', 'classic', null, 'abandoned')
    await play(outside, '2030-02-28')
    await play(outside, '2030-03-15')
    await play(own, '2030-03-02')
    await play(own, '2030-03-03')
    const days = async (exclude: string[]) =>
      Object.fromEntries((await run(exitTestSql('2030-03-01', exclude))).map((r) => [r.device_id, r.days]))
    expect(await days([])).toEqual({ [two]: 2, [one]: 1, [own]: 2 })
    expect(await days([own.slice(0, 8)])).toEqual({ [two]: 2, [one]: 1 })
  })
})

test('daily-stats: starts, finishes and average per date, and who finished 3 in a week', async () => {
  const [often, once, own] = await Promise.all([newDevice(), newDevice(), newDevice()])
  const daily = (id: string, date: string, status = 'finished') =>
    db
      .prepare("INSERT INTO round (id, device_id, mode, start_lang, status, config_version, started_at, daily_date, correct) VALUES (?, ?, 'classic', 'en', ?, 3, ?, ?, 4)")
      .bind(crypto.randomUUID(), id, status, date, date)
      .run()
  for (const d of ['2031-03-01', '2031-03-03', '2031-03-07']) await daily(often, d)
  await daily(once, '2031-03-01', 'abandoned')
  for (const d of ['2031-03-01', '2031-03-02', '2031-03-08']) await daily(own, d) // the third is outside the week
  expect((await run(dailyDatesSql('2031-03-01', [own.slice(0, 8)])))[0]).toEqual({ date: '2031-03-01', started: 2, finished: 1, average: 4 })
  expect(await run(dailyRegularsSql('2031-03-01', []))).toEqual([{ devices: 1 }])
  expect(await run(dailyRegularsSql('2031-03-01', [often.slice(0, 8)]))).toEqual([{ devices: 0 }])
})

describe('bad input never reaches SQL', () => {
  const bad = ['', 'short', "x' OR '1'='1", 'abcdef;DROP TABLE report', 'abc%def', 'a'.repeat(41), 'abcdef\n']
  test.each(bad)('%j is refused', (id) => {
    for (const build of [reportSql, confirmSql, dismissSql, deviceSql, deleteDeviceSql]) expect(() => build(id)).toThrow(/ID/)
    for (const build of [exitTestSql, dailyDatesSql, dailyRegularsSql]) expect(() => build('2030-03-01', [id])).toThrow(/ID/)
  })
  test.each(['', '2030-3-1', '2030-02-31', "2030-03-01'", 'yesterday'])('date %j is refused', (since) => {
    for (const build of [exitTestSql, dailyDatesSql, dailyRegularsSql]) expect(() => build(since, [])).toThrow(/date/)
  })
})

describe('nicknames', () => {
  const join = (deviceId: string, name: string) => post('/v1/nickname', { deviceId, name })

  test('lists them and counts the week’s players, with and without one', async () => {
    const [joined] = [await newDevice(), await newDevice()]
    const [before] = await run(joinedSql())
    await join(joined, 'Lista')
    expect((await run(nicknamesSql())).find((r) => r.name === 'Lista')).toMatchObject({ device_id: joined, blocked: 0 })
    expect((await run(joinedSql()))[0]).toEqual({ devices: before.devices, joined: before.joined + 1 })
  })

  test('removing one keeps the progress and lets the player choose again', async () => {
    const id = await newDevice()
    await playDaily(id, 'en')
    await join(id, 'Señor Malo')
    const { player: _p, ...before } = (await post('/v1/session', { deviceId: id })).json.me
    await run(removeNicknameSql('senor malo', false))
    expect(await run(nicknameSql('Señor Malo'))).toEqual([])
    const { player, ...after } = (await post('/v1/session', { deviceId: id })).json.me
    expect(player).toEqual({ nickname: null, canJoin: true, public: false, progress: null, groups: [] })
    expect(after).toEqual(before)
    expect((await join(id, 'Bueno')).status).toBe(200)
  })

  test('blocking lasts until it is undone', async () => {
    const id = await newDevice()
    await join(id, 'Fuera')
    await run(removeNicknameSql('Fuera', true))
    expect((await join(id, 'Otra vez')).status).toBe(403)
    expect(await run(playerSql(id))).toMatchObject([{ blocked: 1 }])
    await run(unblockSql(id))
    expect((await join(id, 'Otra vez')).status).toBe(200)
  })

  test('nothing typed can break out of the SQL', () => {
    expect(removeNicknameSql("x'; DROP TABLE player; --", false)).toContain("key = 'xdroptableplayer'")
    expect(() => nicknameSql("';--")).toThrow(/Not a valid nickname/)
    expect(() => unblockSql("x' OR 1=1")).toThrow(/Not a valid ID/)
  })
})

describe('groups', () => {
  test('list, rename, remove a member with a new invite, and delete; a group left empty by delete-device goes too', async () => {
    const [a, b] = [await newDevice(), await newDevice()]
    const id = crypto.randomUUID()
    const { json } = await post('/v1/groups/create', { deviceId: a, id, name: 'Los Sierra', nickname: 'Jefa Uno' })
    await post('/v1/groups/join', { deviceId: b, code: json.group.code, nickname: 'Primo Dos' })
    expect((await run(groupsSql())).find((g) => g.id === id)).toMatchObject({ name: 'Los Sierra', members: 2 })
    expect((await run(groupMembersSql(id))).map((m) => m.name)).toEqual(['Jefa Uno', 'Primo Dos'])

    await run(renameGroupSql(id, "D'Artagnan y los demás", config))
    expect((await run(groupsSql())).find((g) => g.id === id).name).toBe("D'Artagnan y los demás")
    for (const bad of ["x'; DROP TABLE device; --", 'x']) expect(() => renameGroupSql(id, bad, config)).toThrow()
    expect(() => deleteGroupSql("' OR 1=1")).toThrow()

    await run(removeMemberSql(id, 'nadie', 'CCCCCCCC'))
    expect((await post('/v1/groups/view', { deviceId: a, id })).json.group.code).toBe(json.group.code)
    await run(removeMemberSql(id, 'primo dos', 'CCCCCCCC'))
    expect((await post('/v1/groups/view', { deviceId: a, id })).json.group).toMatchObject({ code: 'CCCCCCCC', members: [{ name: 'Jefa Uno' }] })
    expect((await post('/v1/groups/view', { deviceId: b, id })).status).toBe(404)

    await run(deleteDeviceSql(a))
    expect((await run(groupsSql())).some((g) => g.id === id)).toBe(false)
    const second = crypto.randomUUID()
    await post('/v1/groups/create', { deviceId: b, id: second, name: 'Otro' })
    await run(deleteGroupSql(second))
    expect((await post('/v1/session', { deviceId: b })).json.me.player).toMatchObject({ nickname: 'Primo Dos', groups: [] })
  })
})
