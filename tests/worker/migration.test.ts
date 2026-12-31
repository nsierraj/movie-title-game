// Migrations run on live data: 0002 must keep every step 2 row (003 FR-025), 0003 every daily (004 FR-030)
// 0004 every round (005 FR-019), 0005 everything (007 SC-003) 0006 everyone's place in public (010 FR-013)
// and 0007 every answer (011 SC-003).
import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'

const db = env.DB
const all = async (sql: string) => (await db.prepare(sql).all<any>()).results

test('step 2 data survives, and the new indexes allow exactly one daily per date', async () => {
  // Back to an empty database, then only the step 2 migration.
  for (const t of ['answer', 'round_question', 'round', 'progress', 'movie_correct', 'play_day', 'badge_award', 'report', 'daily_movie', 'daily_challenge', 'player', 'board', 'board_winner', 'recovery', 'recovery_try', 'group_member', 'player_group', 'invite_try', 'device', 'd1_migrations']) {
    await db.prepare(`DROP TABLE IF EXISTS ${t}`).run()
  }
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 1))
  await db.batch(
    [
      "INSERT INTO device VALUES ('d', 't', 't')",
      "INSERT INTO progress (device_id, xp, best_classic) VALUES ('d', 500, 2825)",
      "INSERT INTO round (id, device_id, mode, start_lang, status, config_version, started_at) VALUES ('old', 'd', 'classic', 'en', 'active', 2, 't')",
      "INSERT INTO round_question VALUES ('old', 0, 'm', 'easy', '[]', '{}', 't')",
      "INSERT INTO answer VALUES ('old', 0, 1, 1, '[]', 100, 1, 't', 5)",
      "INSERT INTO badge_award VALUES ('d', 'opening-night', 'old', 't', 1)",
    ].map((s) => db.prepare(s)),
  )
  const tables = ['device', 'progress', 'round_question', 'answer', 'badge_award']
  const before = await Promise.all(tables.map((t) => all(`SELECT * FROM ${t}`)))
  const [round] = await all('SELECT * FROM round')

  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 2))
  expect(await Promise.all(tables.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(before)
  expect(await all('SELECT * FROM round')).toEqual([{ ...round, daily_date: null }])

  const add = (id: string, date: string | null) =>
    db
      .prepare("INSERT INTO round (id, device_id, mode, start_lang, status, config_version, started_at, daily_date) VALUES (?, 'd', 'classic', 'es', 'active', 3, 't', ?)")
      .bind(id, date)
      .run()
  await add('daily', '2026-12-29') // beside the active Classic round
  await expect(add('again', '2026-12-29')).rejects.toThrow(/UNIQUE/)
  await expect(add('second-classic', null)).rejects.toThrow(/UNIQUE/)

  // Leaderboards: nothing changes, and nobody is on a board without joining.
  const kept = [...tables, 'round']
  const rows = await Promise.all(kept.map((t) => all(`SELECT * FROM ${t}`)))
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 3))
  expect(await Promise.all(kept.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(rows)
  for (const t of ['player', 'board', 'board_winner']) expect(await all(`SELECT * FROM ${t}`)).toEqual([])

  // Filters: every earlier round counts as unfiltered.
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 4))
  expect(await Promise.all(tables.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(rows.slice(0, -1))
  expect(await all('SELECT * FROM round')).toEqual(rows.at(-1)!.map((r) => ({ ...r, filter_json: null })))

  // Recovery codes: nothing changes, and nobody has a code without asking.
  const four = [...kept, 'player', 'board', 'board_winner']
  const beforeCodes = await Promise.all(four.map((t) => all(`SELECT * FROM ${t}`)))
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 5))
  expect(await Promise.all(four.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(beforeCodes)
  for (const t of ['recovery', 'recovery_try']) expect(await all(`SELECT * FROM ${t}`)).toEqual([])

  // Groups: whoever had a nickname stays on the public boards, and nobody is in a group.
  await db.prepare("INSERT INTO player (device_id, name, key, joined_at, day) VALUES ('d', 'Ana', 'ana', 't', 't')").run()
  await db.prepare("INSERT INTO recovery VALUES ('d', 'CODE', 't')").run()
  const five = [...four.filter((t) => t !== 'player'), 'recovery', 'recovery_try']
  const beforeGroups = await Promise.all(five.map((t) => all(`SELECT * FROM ${t}`)))
  const [player] = await all('SELECT * FROM player')
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 6))
  expect(await Promise.all(five.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(beforeGroups)
  expect(await all('SELECT * FROM player')).toEqual([{ ...player, public: 1 }])
  for (const t of ['player_group', 'group_member', 'invite_try']) expect(await all(`SELECT * FROM ${t}`)).toEqual([])

  // Hints: nothing changes, and no earlier question had one.
  const six = [...five.filter((t) => t !== 'round_question'), 'player']
  const beforeHints = await Promise.all(six.map((t) => all(`SELECT * FROM ${t}`)))
  const questions = await all('SELECT * FROM round_question')
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 7))
  expect(await Promise.all(six.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(beforeHints)
  expect(await all('SELECT * FROM round_question')).toEqual(questions.map((q) => ({ ...q, hint_json: null })))

  // Progress in groups: nothing changes, and nobody's is shared until they're told.
  const seven = [...six.filter((t) => t !== 'player'), 'round_question', 'player_group', 'group_member', 'invite_try']
  const beforeProgress = await Promise.all(seven.map((t) => all(`SELECT * FROM ${t}`)))
  await applyD1Migrations(db, env.TEST_MIGRATIONS)
  expect(await Promise.all(seven.map((t) => all(`SELECT * FROM ${t}`)))).toEqual(beforeProgress)
  expect(await all('SELECT * FROM player')).toEqual([{ ...player, public: 1, progress: null }])
})
