// Badges on the server (spec US3, FR-014 to FR-016; data-model.md BadgeAward, Progress, PlayDay).
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { config } from '../../server/context.ts'
import { correctIdx, newDevice, playClassic, playSurvival, post, wrongOf } from './helpers.ts'

const db = env.DB
const allWrong = { pick: (_i: number, c: number) => wrongOf(c) }
const goal = (badge: string) => config.badges.find((b) => b.id === badge)!.n!
const awards = async (id: string) =>
  (await db.prepare('SELECT * FROM badge_award WHERE device_id = ? ORDER BY badge_id').bind(id).all<any>()).results
const progressOf = (id: string) => db.prepare('SELECT * FROM progress WHERE device_id = ?').bind(id).first<any>()
const meOf = async (id: string) => (await post('/v1/session', { deviceId: id })).json.me
const award = (id: string, badge: string) =>
  db.prepare("INSERT INTO badge_award (device_id, badge_id, round_id, awarded_at) VALUES (?, ?, NULL, '2026-12-28T00:00:00Z')").bind(id, badge).run()

describe('awards', () => {
  test('one Classic round in each language earns Opening Night, then Double Feature', async () => {
    const id = await newDevice()
    const first = await playClassic(id, 'en', { seed: 1, ...allWrong })
    expect(first.results.newBadges).toEqual(['opening-night', 'lost-both-ways'])
    const second = await playClassic(id, 'es', { seed: 2, ...allWrong })
    expect(second.results.newBadges).toEqual(['double-feature']) // earned ones are not repeated
    const rows = await awards(id)
    expect(rows.map((r) => r.badge_id)).toEqual(['double-feature', 'lost-both-ways', 'opening-night'])
    expect(rows.every((r) => r.announced === 1)).toBe(true)
    expect(rows.find((r) => r.badge_id === 'opening-night').round_id).toBe(first.results.roundId)
  })

  test('a repeated or concurrent last next awards once, and each reply lists the badges', async () => {
    const id = await newDevice()
    let q = (await post('/v1/rounds', { deviceId: id, mode: 'survival', lang: 'en' })).json
    for (let i = 0; ; i++) {
      await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: i, choice: wrongOf(await correctIdx(q.roundId, i)) })
      if (i === config.survival.lives - 1) break
      q = (await post('/v1/rounds/next', { deviceId: id, roundId: q.roundId, idx: i })).json.question
    }
    const body = { deviceId: id, roundId: q.roundId, idx: q.idx }
    const [a, b] = await Promise.all([post('/v1/rounds/next', body), post('/v1/rounds/next', body)])
    expect(a.json.results.newBadges).toEqual(['opening-night'])
    expect(b.json).toEqual(a.json)
    expect((await post('/v1/rounds/next', body)).json).toEqual(a.json)
    expect(await awards(id)).toHaveLength(1)
  })

  test('an abandoned round changes nothing', async () => {
    const id = await newDevice()
    const before = await progressOf(id)
    const { json: q } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })
    await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 0, choice: 0 })
    await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })
    expect(await awards(id)).toEqual([])
    expect(await progressOf(id)).toEqual(before)
  })

  test("Survival badges come from the run's answers", async () => {
    const { results } = await playSurvival(await newDevice(), 'en') // every fixture movie, all right
    expect(results.newBadges).toEqual(['opening-night', 'not-a-scratch'])
  })

  test('a streak on the last life earns Happy Ending', async () => {
    const { lives } = config.survival
    const { results } = await playSurvival(await newDevice(), 'en', { pick: (i, c) => (i < lives - 1 ? wrongOf(c) : c) })
    expect(results.newBadges).toEqual(['opening-night', 'happy-ending'])
  })
})

describe('counters', () => {
  test('Progress, MovieCorrect and PlayDay match the answers', async () => {
    const id = await newDevice()
    const { results } = await playClassic(id, 'en', { seed: 21, pick: (i, c) => (i % 2 ? c : wrongOf(c)) })
    const rows = (
      await db
        .prepare('SELECT q.choices_json, a.choice, a.correct FROM answer a JOIN round_question q ON q.round_id = a.round_id AND q.idx = a.idx WHERE a.round_id = ?')
        .bind(results.roundId)
        .all<any>()
    ).results.map((r) => ({ choices: JSON.parse(r.choices_json) as { types: string[] }[], choice: r.choice, correct: r.correct }))
    const p = await progressOf(id)
    expect(p.spain_rejected).toBe(rows.filter((r) => r.choices.some((c, i) => c.types.includes('spain') && i !== r.choice)).length)
    expect(p.spain_rejected).toBeGreaterThan(0)
    expect(p.literal_picked).toBe(rows.filter((r) => r.choices[r.choice].types.includes('literal')).length)
    expect(JSON.parse(p.langs_finished)).toEqual(['en'])
    const day = await db.prepare('SELECT * FROM play_day WHERE device_id = ?').bind(id).first<any>()
    expect(day).toMatchObject({ mode: 'classic', rounds: 1, day: p.last_day })
    const movies = await db.prepare('SELECT COUNT(*) AS n FROM movie_correct WHERE device_id = ?').bind(id).first<any>()
    expect(movies.n).toBe(rows.filter((r) => r.correct === 1).length)
  })

  test('the stored counters lead to their badges', async () => {
    const id = await newDevice()
    await db
      .prepare("UPDATE progress SET spain_rejected = ?, rounds_finished = ?, best_classic = 1, last_day = '2026-01-01' WHERE device_id = ?")
      .bind(goal('not-from-madrid') - 1, goal('marathon') - 1, id)
      .run()
    await db.batch(
      Array.from({ length: goal('movie-buff') - 1 }, (_, i) =>
        db.prepare('INSERT INTO movie_correct (device_id, movie_id) VALUES (?, ?)').bind(id, `old-${i}`),
      ),
    )
    const { results } = await playClassic(id, 'en', { seed: 21 })
    expect(results.newBadges).toEqual(
      expect.arrayContaining(['full-marquee', 'not-from-madrid', 'movie-buff', 'the-sequel', 'the-return', 'marathon']),
    )
  })

  test('Large Popcorn needs its rounds on one day', async () => {
    const id = await newDevice()
    const n = goal('large-popcorn')
    await db.prepare("INSERT INTO play_day (device_id, day, mode, rounds) VALUES (?, '2026-01-01', 'classic', ?)").bind(id, n - 1).run()
    for (let i = 1; i < n; i++) expect((await playClassic(id, 'en')).results.newBadges).not.toContain('large-popcorn')
    expect((await playClassic(id, 'en')).results.newBadges).toContain('large-popcorn')
  })
})

describe('me', () => {
  test('lists every badge in config order, with counts for the running totals', async () => {
    const id = await newDevice()
    await playClassic(id, 'en', { seed: 21 })
    const { badges } = await meOf(id)
    expect(badges.map((b: any) => b.id)).toEqual(config.badges.map((b) => b.id))
    const of = (badge: string) => badges.find((b: any) => b.id === badge)
    expect(of('opening-night')).toEqual({ id: 'opening-night', earned: true, awardedAt: expect.any(String) })
    expect(of('film-critic')).toEqual({ id: 'film-critic', earned: false, awardedAt: null })
    expect(of('marathon').progress).toEqual({ n: 1, of: goal('marathon') })
    expect(of('movie-buff').progress).toEqual({ n: config.classic.questionsPerRound, of: goal('movie-buff') })
    expect(of('not-from-madrid').progress.n).toBe((await progressOf(id)).spain_rejected)
  })

  test('a badge earned outside a round stays unannounced until the browser says it was shown', async () => {
    const id = await newDevice()
    const other = await newDevice()
    await award(id, 'film-critic')
    await award(id, 'marathon')
    await award(other, 'film-critic')
    expect((await meOf(id)).unannounced).toEqual(['marathon', 'film-critic'])
    const r = await post('/v1/me/announced', { deviceId: id, badges: ['film-critic', 7, 'nope'] })
    expect(r.status).toBe(200)
    expect(r.json).toEqual({})
    expect((await meOf(id)).unannounced).toEqual(['marathon'])
    expect((await meOf(other)).unannounced).toEqual(['film-critic'])
    expect((await post('/v1/me/announced', { deviceId: id })).status).toBe(200)
  })
})
