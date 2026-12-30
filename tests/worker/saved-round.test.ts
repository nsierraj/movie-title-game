// The saved Classic or Survival round (specs/012-redesign/step-1-menu.md, task 1).
import { describe, expect, test } from 'vitest'
import { correctIdx, newDevice, playClassic, post, today } from './helpers.ts'

const savedOf = async (deviceId: string) => (await post('/v1/session', { deviceId })).json.me.saved
const resume = async (deviceId: string) => (await post('/v1/rounds/resume', { deviceId })).json
const start = async (deviceId: string, mode: string) => (await post('/v1/rounds', { deviceId, mode, lang: 'en' })).json

describe('the saved round', () => {
  test('there is none at first, nor after a round ends', async () => {
    const deviceId = await newDevice()
    expect(await savedOf(deviceId)).toBeNull()
    expect(await resume(deviceId)).toEqual({})
    await playClassic(deviceId, 'en')
    expect(await savedOf(deviceId)).toBeNull()
    expect(await resume(deviceId)).toEqual({})
  })

  test('it follows the round: question, then reveal with its points, then the next question', async () => {
    const deviceId = await newDevice()
    const q = await start(deviceId, 'classic')
    expect(await savedOf(deviceId)).toEqual({ roundId: q.roundId, mode: 'classic', idx: 0, total: 10, score: 0 })
    const open = await resume(deviceId)
    expect(open).toEqual({ question: q }) // exactly what the round showed, so no answer in it

    const choice = await correctIdx(q.roundId, 0)
    const reveal = (await post('/v1/rounds/answer', { deviceId, roundId: q.roundId, idx: 0, choice })).json
    expect(await resume(deviceId)).toEqual({ reveal })
    expect((await savedOf(deviceId)).score).toBe(reveal.hud.score)
    expect(reveal.hud.score).toBeGreaterThan(0)

    const { question } = (await post('/v1/rounds/next', { deviceId, roundId: q.roundId, idx: 0 })).json
    expect(await resume(deviceId)).toEqual({ question })
    expect((await savedOf(deviceId)).idx).toBe(1)
  })

  test('a daily opened later does not hide it, and is never returned as one', async () => {
    const deviceId = await newDevice()
    const date = await today(deviceId)
    await post('/v1/daily', { deviceId, date, lang: 'en' })
    expect(await savedOf(deviceId)).toBeNull()
    expect(await resume(deviceId)).toEqual({})
    const q = await start(deviceId, 'survival')
    await post('/v1/daily', { deviceId, date, lang: 'en' })
    expect(await savedOf(deviceId)).toEqual({ roundId: q.roundId, mode: 'survival', idx: 0, total: null, score: 0 })
    expect((await resume(deviceId)).question.roundId).toBe(q.roundId)
  })

  test('a new round takes its place, and another device sees nothing', async () => {
    const deviceId = await newDevice()
    await start(deviceId, 'classic')
    const second = await start(deviceId, 'survival')
    expect((await savedOf(deviceId)).roundId).toBe(second.roundId)
    expect(await resume(await newDevice())).toEqual({})
  })
})
