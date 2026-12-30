import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createSound, SOUNDS, type SoundName } from '../../src/audio/sound.ts'

/** Records the notes started and the sounds faded out. */
function fakeAudio(state: 'running' | 'suspended' = 'running') {
  const log = { contexts: 0, notes: [] as number[], fades: 0, allow: () => {} }
  const newContext = () => {
    log.contexts++
    const context = {
      state,
      currentTime: 0,
      destination: {},
      resume: () =>
        new Promise<void>((resolve) => {
          log.allow = () => {
            context.state = 'running'
            resolve()
          }
        }),
      createGain: () => ({
        gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime: () => log.fades++ },
        connect: (to: unknown) => to,
      }),
      createOscillator: () => {
        const tone = { frequency: { value: 0 }, connect: (to: unknown) => to, start: () => log.notes.push(tone.frequency.value), stop() {} }
        return tone
      },
    }
    return context as unknown as AudioContext
  }
  return { log, newContext }
}

const settle = () => vi.advanceTimersByTimeAsync(0)
/** Each note comes with its overtone. */
const tones = (name: SoundName) => SOUNDS[name].flatMap(([hz]) => [hz, hz * 2])

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('sound', () => {
  test('off never starts the audio', async () => {
    const { log, newContext } = fakeAudio()
    const sound = createSound(false, newContext)
    sound.wake()
    sound.play('right')
    await settle()
    expect(log.contexts).toBe(0)
  })

  test('plays the notes of the sound asked for, on one context', async () => {
    const { log, newContext } = fakeAudio()
    const sound = createSound(true, newContext)
    sound.play('right')
    await settle()
    sound.play('wrong')
    await settle()
    expect(log.notes).toEqual([...tones('right'), ...tones('wrong')])
    expect(log.contexts).toBe(1)
    expect(log.fades).toBe(1) // the first one gave way
  })

  test('two at once: only the last plays', async () => {
    const { log, newContext } = fakeAudio()
    const sound = createSound(true, newContext)
    sound.play('right')
    sound.play('finish')
    await settle()
    expect(log.notes).toEqual(tones('finish'))
  })

  test('turning it off stops what plays and what was about to', async () => {
    const { log, newContext } = fakeAudio()
    const sound = createSound(true, newContext)
    sound.play('right')
    await settle()
    sound.set(false)
    expect(log.fades).toBe(1)
    sound.set(true)
    sound.play('wrong')
    sound.set(false)
    await settle()
    expect(log.notes).toEqual(tones('right'))
  })

  test('a sound the browser allows too late is dropped', async () => {
    const { log, newContext } = fakeAudio('suspended')
    const sound = createSound(true, newContext)
    sound.play('right')
    await vi.advanceTimersByTimeAsync(1500)
    log.allow()
    await settle()
    expect(log.notes).toEqual([])
    sound.play('wrong')
    await settle()
    expect(log.notes).toEqual(tones('wrong'))
  })

  test('a browser without audio is silent, not broken', async () => {
    const sound = createSound(true, () => {
      throw new Error('no audio')
    })
    expect(() => {
      sound.wake()
      sound.play('right')
      sound.set(false)
    }).not.toThrow()
    await settle()
  })

  test('four sounds, all different, none over 1.5 seconds', () => {
    const all = Object.values(SOUNDS)
    expect(new Set(all.map((notes) => JSON.stringify(notes))).size).toBe(4)
    for (const notes of all) for (const [, at, length] of notes) expect(at + length).toBeLessThanOrEqual(1.5)
  })
})
