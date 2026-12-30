import { draw, puff, type Mood } from './palomitas-art.ts'

/** The character. Decoration: whatever it shows is also said in text. */
export function Palomitas({ mood, dark }: { mood: Mood; dark?: boolean }) {
  // Fixed drawings from this repository, never text from a player.
  return (
    <svg
      class={`palomitas is-${mood}`}
      viewBox="6 0 188 222"
      aria-hidden="true"
      data-testid="palomitas"
      data-mood={mood}
      dangerouslySetInnerHTML={{ __html: draw(mood, dark) }}
    />
  )
}

const PUFF = puff(24, 24)
const PUFFS = Array.from({ length: 18 }, (_, i) => i)

/** Popcorn thrown over the whole screen, once, for a special moment. It never takes a tap. */
export function Popcorn() {
  return (
    <div class="popcorn" aria-hidden="true" data-testid="popcorn">
      {PUFFS.map((i) => (
        <svg
          key={i}
          viewBox="0 0 48 48"
          // Spread evenly, but not in an order anyone would notice.
          style={{ left: `${(i * 37) % 96}%`, '--turn': `${i % 2 ? 1 : -1}`, '--up': `${-55 - ((i * 23) % 40)}vh`, animationDelay: `${(i * 53) % 400}ms` }}
          dangerouslySetInnerHTML={{ __html: PUFF }}
        />
      ))}
    </div>
  )
}
