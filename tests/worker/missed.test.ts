// Titles I missed (specs/006-missed-titles/contracts/api.md).
import { describe, expect, test } from 'vitest'
import { catalog } from '../../server/context.ts'
import { createRng } from '../../src/game/random.ts'
import { correctIdx, newDevice, playClassic, playDaily, playSurvival, post, wrongOf, type Played } from './helpers.ts'

const missed = async (deviceId: string) => (await post('/v1/missed', { deviceId })).json.movies as any[]
const ids = (movies: any[]) => movies.map((m) => m.movieId)
const isWrong = (r: any) => r.picked !== r.correctIdx
const wrongIn = (p: Played) => p.reveals.filter(isWrong).map((r) => r.movieId)
const allWrong = (_i: number, c: number) => wrongOf(c)

describe('the full list', () => {
  test('starts empty, then holds the misses, latest first, with their titles and nothing else', async () => {
    const id = await newDevice()
    expect(await missed(id)).toEqual([])
    const round = await playClassic(id, 'en', { pick: (i, c) => (i % 3 === 0 ? wrongOf(c) : c) })
    const list = await missed(id)
    expect(ids(list)).toEqual(wrongIn(round).reverse())
    expect(list).toHaveLength(4)
    for (const m of list) {
      const { original, mexico, spain } = catalog.find((c) => c.id === m.movieId)!.titles
      expect(m).toEqual({ movieId: m.movieId, titles: { original, mexico, spain } })
    }
  })

  test('a right answer in another mode and language takes a movie off, and a new miss puts it back', async () => {
    const id = await newDevice()
    await playClassic(id, 'en', { pick: allWrong })
    expect(await missed(id)).toHaveLength(10)
    await playSurvival(id, 'es') // every fixture movie, all right
    expect(await missed(id)).toEqual([])
    const again = await playSurvival(id, 'en', { pick: allWrong })
    expect(ids(await missed(id))).toEqual(wrongIn(again).reverse())
  })

  test('after random rounds in every mode, it equals the movies whose latest answer is wrong', async () => {
    const id = await newDevice()
    const rng = createRng(7)
    const pick = (_i: number, c: number) => (rng() < 0.5 ? c : wrongOf(c))
    const latest = new Map<string, boolean>()
    for (let i = 0; i < 6; i++) {
      const lang = i % 2 ? 'es' : 'en'
      const played = i === 3 ? await playDaily(id, lang, { pick }) : i % 3 === 1 ? await playSurvival(id, lang, { pick }) : await playClassic(id, lang, { pick })
      for (const r of played.reveals) {
        latest.delete(r.movieId) // so the map keeps the order of the latest answers
        latest.set(r.movieId, isWrong(r))
      }
      expect(ids(await missed(id))).toEqual([...latest].filter(([, wrong]) => wrong).map(([m]) => m).reverse())
    }
  })

  test('holds only locked answers: an unfinished round adds what was answered, never what is open or to come', async () => {
    const id = await newDevice()
    const q = (await post('/v1/rounds', { deviceId: id, mode: 'classic', lang: 'en' })).json
    expect(await missed(id)).toEqual([])
    const choice = wrongOf(await correctIdx(q.roundId, 0))
    const reveal = (await post('/v1/rounds/answer', { deviceId: id, roundId: q.roundId, idx: 0, choice })).json
    await post('/v1/rounds/next', { deviceId: id, roundId: q.roundId, idx: 0 })
    expect(ids(await missed(id))).toEqual([reveal.movieId])
  })

  test("never shows another device's misses, and needs a known device", async () => {
    await playSurvival(await newDevice(), 'en', { pick: allWrong })
    expect(await missed(await newDevice())).toEqual([])
    expect((await post('/v1/missed', { deviceId: 'nobody' })).status).toBe(401)
  })
})

describe("a round's own misses", () => {
  test('Classic and Survival results list them in the order asked', async () => {
    const id = await newDevice()
    await playClassic(id, 'en', { pick: allWrong }) // earlier misses don't show up below
    const classic = await playClassic(id, 'es', { pick: (i, c) => (i > 6 ? wrongOf(c) : c) })
    expect(classic.results.missed).toHaveLength(3)
    expect(ids(classic.results.missed)).toEqual(wrongIn(classic))
    const run = await playSurvival(id, 'en', { pick: (i, c) => (i % 2 ? wrongOf(c) : c) })
    expect(ids(run.results.missed)).toEqual(wrongIn(run))
  })

  test('a perfect round has none', async () => {
    expect((await playClassic(await newDevice(), 'en')).results.missed).toEqual([])
  })

  test('a finished daily still has them when it is opened again', async () => {
    const id = await newDevice()
    const now = '2031-09-03T16:00:00Z'
    const daily = await playDaily(id, 'en', { now, pick: (i, c) => (i < 2 ? wrongOf(c) : c) })
    expect(ids(daily.results.missed)).toEqual(wrongIn(daily))
    const again = (await post('/v1/daily', { deviceId: id, date: '2031-09-03', lang: 'en', now })).json
    expect(again.results.missed).toEqual(daily.results.missed)
  })
})
