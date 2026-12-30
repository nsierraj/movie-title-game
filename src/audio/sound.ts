// The game's sounds (specs/008-sound). Made from notes, so there are no audio files to load.

/** Frequency in Hz, then start and length in seconds. */
type Note = readonly [hz: number, at: number, length: number]

export const SOUNDS = {
  right: [[659.25, 0, 0.35], [987.77, 0.1, 0.6]],
  wrong: [[349.23, 0, 0.35], [293.66, 0.15, 0.6]],
  finish: [[523.25, 0, 0.4], [659.25, 0.13, 0.4], [783.99, 0.26, 0.8]],
  reward: [[523.25, 0, 0.35], [659.25, 0.11, 0.35], [783.99, 0.22, 0.35], [1046.5, 0.33, 0.7], [1318.51, 0.5, 1]],
} as const satisfies Record<string, readonly Note[]>

export type SoundName = keyof typeof SOUNDS

export type Sound = {
  /** Call from a tap that leads to a sound: browsers allow audio only from one. */
  wake: () => void
  /** Replaces the sound before it, if one is still playing. */
  play: (name: SoundName) => void
  /** Turning it off stops what is playing. */
  set: (on: boolean) => void
}

/** Later than this, the moment has passed. */
const LATE_MS = 1000
const VOLUME = 0.22

/** Nothing here may throw or make the game wait: without audio, it plays on in silence. */
export function createSound(on: boolean, newContext = () => new AudioContext()): Sound {
  let context: AudioContext | null = null
  let playing: GainNode | null = null
  let latest = 0

  /** Resolves once the browser allows sound, which may be never. */
  async function ready(): Promise<AudioContext> {
    context ??= newContext()
    if (context.state !== 'running') await context.resume()
    return context
  }

  function stop() {
    latest++
    if (!playing || !context) return
    playing.gain.setTargetAtTime(0, context.currentTime, 0.015) // a short fade, or it clicks
    playing = null
  }

  function schedule(ctx: AudioContext, notes: readonly Note[]) {
    const out = ctx.createGain()
    out.gain.value = VOLUME
    out.connect(ctx.destination)
    playing = out
    for (const [hz, at, length] of notes) {
      const start = ctx.currentTime + at
      // The note and a quiet overtone, which phone speakers carry better than a low note alone.
      for (const [times, level] of [[1, 1], [2, 0.25]]) {
        const tone = ctx.createOscillator()
        const envelope = ctx.createGain()
        tone.frequency.value = hz * times
        envelope.gain.setValueAtTime(0, start)
        envelope.gain.linearRampToValueAtTime(level, start + 0.012)
        envelope.gain.exponentialRampToValueAtTime(0.001, start + length)
        tone.connect(envelope).connect(out)
        tone.start(start)
        tone.stop(start + length)
      }
    }
  }

  return {
    wake() {
      if (on) ready().catch(() => {})
    },
    play(name) {
      if (!on) return
      stop()
      const mine = latest
      const asked = performance.now()
      ready()
        .then((ctx) => {
          if (mine === latest && performance.now() - asked < LATE_MS) schedule(ctx, SOUNDS[name])
        })
        .catch(() => {})
    },
    set(next) {
      on = next
      if (!on) stop()
    },
  }
}
