import { useEffect, useRef, useState } from 'preact/hooks'

/** The player asked their device for less motion. */
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

const LENGTH_MS = 700

/** `value`, counted up to from `from` at first and from the last value after that. */
export function useCount(value: number, from = value): number {
  const [shown, setShown] = useState(() => (calm() ? value : from))
  const last = useRef(shown)
  useEffect(() => {
    const start = last.current
    if (start === value) return
    const show = (n: number) => {
      last.current = n
      setShown(n)
    }
    if (calm()) return show(value)
    let began: number | undefined
    let frame = requestAnimationFrame(function step(time) {
      began ??= time
      const part = Math.min(1, (time - began) / LENGTH_MS)
      show(Math.round(start + (value - start) * (1 - (1 - part) ** 3)))
      if (part < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  // Not `shown`, which the effect only updates after a frame with the old number.
  return calm() ? value : shown
}
