// The daily challenge over the API (specs/003-daily-challenge/contracts/api.md). Each test uses its
// own dates, because a date's challenge is shared by every device.
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { catalog, config, makeCtx } from '../../server/context.ts'
import { startDaily } from '../../server/routes/daily.ts'
import { correctIdx, newDevice, playClassic, playDaily, post, today, wrongOf } from './helpers.ts'

const noon = (date: string) => `${date}T17:00:00Z`
const status = async (deviceId: string, now: string) => (await post('/v1/session', { deviceId, now })).json.me.daily
const start = (deviceId: string, date: string, lang = 'en', now = noon(date)) => post('/v1/daily', { deviceId, date, lang, now })
const answer = async (deviceId: string, q: any, now: string) =>
  post('/v1/rounds/answer', { deviceId, roundId: q.roundId, idx: q.idx, choice: await correctIdx(q.roundId, q.idx), now })
const next = (deviceId: string, q: any, now: string) => post('/v1/rounds/next', { deviceId, roundId: q.roundId, idx: q.idx, now })
const dealt = async (roundId: string) =>
  (await env.DB.prepare('SELECT movie_id, choices_json FROM round_question WHERE round_id = ? ORDER BY idx').bind(roundId).all<any>()).results

describe('the same challenge for everyone', () => {
  test('two devices get the same questions; the other language gets the same movies', async () => {
    const [a, b, c] = [await newDevice(), await newDevice(), await newDevice()]
    const now = noon('2028-01-10')
    const [pa, pb, pc] = [await playDaily(a, 'en', { now }), await playDaily(b, 'en', { now }), await playDaily(c, 'es', { now })]
    const bare = (qs: any[]) => qs.map(({ prompt, choices, total }) => ({ prompt, choices, total }))
    expect(bare(pa.questions)).toEqual(bare(pb.questions))
    expect(pa.reveals.map((r) => r.movieId)).toEqual(pc.reveals.map((r) => r.movieId))
    const difficulty = new Map(catalog.map((m) => [m.id, m.difficulty]))
    expect(pa.reveals.map((r) => difficulty.get(r.movieId))).toEqual(['easy', 'easy', 'medium', 'medium', 'hard'])
    expect(pa.questions.every((q) => q.total === 5)).toBe(true)
  })

  test('two first players at once share one challenge', async () => {
    const ids = await Promise.all([1, 2, 3].map(() => newDevice()))
    const starts = await Promise.all(ids.map((id) => start(id, '2028-01-20')))
    const rounds = await Promise.all(starts.map((s) => dealt(s.json.question.roundId)))
    expect(rounds[0]).toHaveLength(5)
    expect(rounds[1]).toEqual(rounds[0])
    expect(rounds[2]).toEqual(rounds[0])
  })

  test('the next date avoids the movies just used', async () => {
    const id = await newDevice()
    const one = await playDaily(id, 'en', { now: noon('2028-01-25') })
    const two = await playDaily(id, 'en', { now: noon('2028-01-26') })
    const first = new Set(one.reveals.map((r) => r.movieId))
    expect(two.reveals.some((r) => first.has(r.movieId))).toBe(false)
  })

  test('a movie that lost its approval is replaced for later players, not for the one playing', async () => {
    const [early, late] = [await newDevice(), await newDevice()]
    const date = '2028-02-01'
    const { roundId } = (await start(early, date)).json.question
    const before = await dealt(roundId)
    const gone = before[2].movie_id
    const ctx = { ...makeCtx(env), now: () => noon(date), catalog: catalog.filter((m) => m.id !== gone) }
    const res: any = await startDaily(ctx, late, { date, lang: 'en' })
    const after = await dealt(res.question.roundId)
    expect(after.map((q) => q.movie_id)).not.toContain(gone)
    expect(after.filter((_, i) => i !== 2)).toEqual(before.filter((_, i) => i !== 2))
    expect(await dealt(roundId)).toEqual(before)
    const used = (await env.DB.prepare('SELECT movie_id FROM daily_movie WHERE date = ? ORDER BY idx').bind(date).all<any>()).results
    expect(used.map((r) => r.movie_id)).toEqual(after.map((q) => q.movie_id))
  })
})

describe('scoring', () => {
  test('a perfect daily: 950 points, 145 XP, no personal best, all five marks', async () => {
    const id = await newDevice()
    const now = noon('2028-02-10')
    const { results } = await playDaily(id, 'en', { now })
    expect(results).toMatchObject({ mode: 'daily', score: 950, xp: 145, correct: 5, personalBest: null })
    expect(results.daily).toEqual({ date: '2028-02-10', marks: Array(5).fill(true), streak: 1 })
    const { me } = (await post('/v1/session', { deviceId: id, now })).json
    expect(me.level.xp).toBe(145)
    expect(me.best).toEqual({ classic: null, survival: null })
    expect(me.daily).toMatchObject({ status: 'completed', result: { score: 950, correct: 5 }, streak: { days: 1, doneToday: true } })
  })

  test('all wrong still completes it: 50 XP and the streak', async () => {
    const { results } = await playDaily(await newDevice(), 'es', { now: noon('2028-02-11'), pick: (_i, c) => wrongOf(c) })
    expect(results).toMatchObject({ score: 0, xp: 50, daily: { marks: Array(5).fill(false), streak: 1 } })
    expect(results.newBadges).not.toContain('lost-both-ways')
  })

  test("a daily never becomes Classic's personal best", async () => {
    const id = await newDevice()
    await playDaily(id, 'en', { now: noon('2028-02-12') })
    const { results } = await playClassic(id, 'en', { seed: 3, pick: (_i, c) => wrongOf(c) })
    expect(results.personalBest).toEqual({ previous: null, isNew: true })
  })
})

describe('one attempt per date', () => {
  test('starting again, in either language, returns the finished results', async () => {
    const id = await newDevice()
    const date = '2028-03-01'
    const { results } = await playDaily(id, 'en', { now: noon(date) })
    for (const lang of ['en', 'es']) expect((await start(id, date, lang)).json).toEqual({ results })
  })

  test('an unfinished one goes on in its own language', async () => {
    const id = await newDevice()
    const date = '2028-03-02'
    const first = await start(id, date, 'en')
    expect((await start(id, date, 'es')).json).toEqual(first.json)
    expect(await status(id, noon(date))).toMatchObject({ status: 'in-progress', lang: 'en' })
  })

  test('two tabs starting at once get one round with one set of questions', async () => {
    const id = await newDevice()
    const [a, b] = await Promise.all([start(id, '2028-03-03', 'en'), start(id, '2028-03-03', 'es')])
    expect(a.json).toEqual(b.json)
    expect(await dealt(a.json.question.roundId)).toHaveLength(5)
  })

  test('repeated requests on the last question award XP once', async () => {
    const id = await newDevice()
    const now = noon('2028-03-04')
    let q = (await start(id, '2028-03-04')).json.question
    for (let i = 0; i < 4; i++) {
      await answer(id, q, now)
      q = (await next(id, q, now)).json.question
    }
    await Promise.all([answer(id, q, now), answer(id, q, now), answer(id, q, now)])
    await Promise.all([next(id, q, now), next(id, q, now)])
    const { me } = (await post('/v1/session', { deviceId: id, now })).json
    expect(me.level.xp).toBe(145)
  })

  test('a future or past date, or a bad request, starts nothing', async () => {
    const id = await newDevice()
    const now = noon('2028-03-05')
    for (const date of ['2028-03-06', '2028-03-04']) expect(await start(id, date, 'en', now)).toMatchObject({ status: 409, json: { error: 'stale' } })
    expect((await start(id, 'today', 'en', now)).status).toBe(400)
    expect((await start(id, '2028-03-05', 'fr', now)).status).toBe(400)
  })
})

describe('resuming and pausing', () => {
  test('10 interruptions in a row lose nothing (SC-003)', async () => {
    const id = await newDevice()
    const now = noon('2028-04-01')
    let q = (await start(id, '2028-04-01')).json.question
    let interruptions = 0
    for (let i = 0; i < 5; i++) {
      const session = await post('/v1/session', { deviceId: id, now })
      expect(session.json.current).toEqual({ question: q })
      const reveal = (await answer(id, q, now)).json
      const again = await post('/v1/session', { deviceId: id, now })
      if (i < 4) expect(again.json.current).toEqual({ reveal })
      else expect(again.json.current.results).toMatchObject({ score: 950 })
      interruptions += 2
      if (i < 4) q = (await next(id, q, now)).json.question
    }
    expect(interruptions).toBe(10)
  })

  test('it completes when the fifth answer locks, without asking for the results', async () => {
    const id = await newDevice()
    const now = noon('2028-04-02')
    let q = (await start(id, '2028-04-02')).json.question
    for (let i = 0; i < 4; i++) {
      await answer(id, q, now)
      q = (await next(id, q, now)).json.question
    }
    const last = await answer(id, q, now)
    expect(last.json.roundOver).toBe(true)
    expect(await status(id, now)).toMatchObject({ status: 'completed', streak: { days: 1 } })
  })

  test('a Classic round leaves it waiting, and it leaves an unfinished Classic round waiting', async () => {
    const id = await newDevice()
    const date = '2028-04-03'
    const daily = (await start(id, date)).json.question
    await playClassic(id, 'en', { seed: 4 })
    expect((await start(id, date)).json).toEqual({ question: daily })
    // Later than the daily's own activity, so the session resumes this one.
    const later = `${date}T18:00:00Z`
    const classic = (await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en', now: later })).json
    expect((await post('/v1/session', { deviceId: id, now: later })).json.current.question.roundId).toBe(classic.roundId)
    await playDaily(id, 'en', { now: later })
    expect((await post('/v1/session', { deviceId: id, now: later })).json.current.question.roundId).toBe(classic.roundId)
  })
})

describe('midnight, US Eastern', () => {
  const lateNight = '2028-05-02T03:59:00Z' // 11:59 PM on the 1st
  const afterMidnight = '2028-05-02T04:01:00Z'

  test('the date and the next reset come from the server', async () => {
    const id = await newDevice()
    expect(await today(id, lateNight)).toBe('2028-05-01')
    expect(await today(id, afterMidnight)).toBe('2028-05-02')
    expect((await status(id, lateNight)).nextAt).toBe('2028-05-02T04:00:00.000Z')
  })

  test("one started before midnight can be finished after, and counts for its own date's streak", async () => {
    const id = await newDevice()
    await playDaily(id, 'en', { now: noon('2028-04-30') })
    let q = (await start(id, '2028-05-01', 'en', lateNight)).json.question
    const s = (await post('/v1/session', { deviceId: id, now: afterMidnight })).json
    expect(s.current).toEqual({}) // offered on the start screen, not opened
    expect(s.me.daily).toMatchObject({ date: '2028-05-02', status: 'available', unfinished: '2028-05-01', streak: { days: 0 } })
    expect((await start(id, '2028-05-01', 'en', afterMidnight)).json.question).toEqual(q)
    for (let i = 0; i < 5; i++) {
      await answer(id, q, afterMidnight)
      q = (await next(id, q, afterMidnight)).json.question ?? q
    }
    expect(await status(id, afterMidnight)).toMatchObject({ unfinished: null, streak: { days: 2, doneToday: false } })
  })

  test("starting the new one closes yesterday's for good", async () => {
    const id = await newDevice()
    const q = (await start(id, '2028-05-01', 'en', lateNight)).json.question
    await start(id, '2028-05-02', 'en', afterMidnight)
    expect(await status(id, afterMidnight)).toMatchObject({ status: 'in-progress', unfinished: null })
    expect((await answer(id, q, afterMidnight)).status).toBe(409)
    expect((await start(id, '2028-05-01', 'en', afterMidnight)).status).toBe(409)
  })

  test('two days later it is closed, even with nothing started since', async () => {
    const id = await newDevice()
    const q = (await start(id, '2028-05-01', 'en', lateNight)).json.question
    const later = noon('2028-05-03')
    expect((await answer(id, q, later)).status).toBe(409)
    expect((await next(id, q, later)).status).toBe(409)
    expect(await status(id, later)).toMatchObject({ status: 'available', unfinished: null })
  })
})

describe('streak', () => {
  test('7 days in a row earn the badge once; a missed day starts over', async () => {
    const id = await newDevice()
    const goal = config.badges.find((b) => b.id === 'all-day-ticket')!.n!
    const play = async (day: number) => (await playDaily(id, 'en', { now: noon(`2028-06-${String(day).padStart(2, '0')}`) })).results
    for (let day = 1; day <= goal; day++) {
      const r = await play(day)
      expect(r.daily.streak).toBe(day)
      expect(r.newBadges.includes('all-day-ticket')).toBe(day === goal)
    }
    const { me } = (await post('/v1/session', { deviceId: id, now: noon('2028-06-07') })).json
    expect(me.badges.find((b: any) => b.id === 'all-day-ticket').earned).toBe(true)
    expect(me.badges.find((b: any) => b.id === 'cult-classic').progress).toEqual({ n: 7, of: 30 })
    expect((await status(id, noon('2028-06-09'))).streak).toEqual({ days: 0, doneToday: false })
    const back = await play(9)
    expect(back.daily.streak).toBe(1)
    expect(back.newBadges).not.toContain('all-day-ticket')
  })
})
