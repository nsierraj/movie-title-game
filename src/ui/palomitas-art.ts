// Palomitas, the popcorn tub: six expressions approved by the owner on 2026-12-30 (specs/012-redesign/step-3-palomitas.md).
export type Mood = 'hello' | 'ask' | 'right' | 'wrong' | 'party' | 'sleep'

const INK = '#211a2c', PINK = '#d6006f', CREAM = '#fff3cf', SUN = '#ffc21a'
const line = (d: string, w = 4.5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const PUFF = 'M-15 4C-22-6-12-17-4-13 0-22 15-19 14-9 24-6 21 9 12 10 9 19-5 19-7 12-12 14-17 10-15 4Z'
export const puff = (x: number, y: number, s = 1, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="${PUFF}" fill="${CREAM}" stroke="${INK}" stroke-width="3.4"/><path d="M-5-3q4-6 9-1M1 7q6 1 8-5" fill="none" stroke="#e8b84a" stroke-width="3" stroke-linecap="round"/></g>`
function star(x: number, y: number, r: number, w = 3): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const q = i % 2 ? r * 0.48 : r
    return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`
  })
  return `<path d="M${points.join('L')}Z" fill="${SUN}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`
}
/** The popcorn on top: x, y from the rim, size, turn. */
const HEAP: [number, number, number, number?][] = [[62, 8, 1.05], [138, 8, 1.05, 40], [84, -6, 1.15, 70], [118, -7, 1.15, 120], [100, -22, 1.15, 20], [76, 14, 1], [124, 14, 1, 60], [100, 9, 1.2, 100]]
const TUB = 'M46 92H154L139 204Q100 213 61 204Z'
const eye = (cx: number, dx: number, dy: number) =>
  `<ellipse cx="${cx}" cy="141" rx="9.5" ry="12" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="${cx + dx}" cy="${141 + dy}" r="5" fill="${INK}"/><circle cx="${cx + dx + 1.7}" cy="${141 + dy - 2}" r="1.8" fill="#fff"/>`
const L = 82, R = 118
const FACES: Record<Mood, string> = {
  hello: eye(L, 0, 0) + line(`M${R - 9} 142q9-9 18 0`, 5) + line('M86 162q14 16 28 0') + line('M112 160q4-1 5-4', 3.5),
  ask: eye(L, 3.8, -2) + eye(R, 3.8, -2) + line(`M${L - 9} 123q9-4 17 1`) + line(`M${R - 8} 118q9-8 18-1`) + line('M90 168q11 5 21-4'),
  right: line(`M${L - 9} 145q9-16 18 0`, 5) + line(`M${R - 9} 145q9-16 18 0`, 5) + `<path d="M83 159h34q-2 23-17 23t-17-23Z" fill="#6d0b35" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M92 177q8-8 16 0-8 6-16 0Z" fill="#ff7aa8"/>`,
  wrong: eye(L, 0, 4) + eye(R, 0, 4) + line(`M${L - 9} 124l17-8`) + line(`M${R + 9} 124l-17-8`) + line('M89 173q11-13 22 0') + `<path d="M126 151q8 11 0 14-8-3 0-14Z" fill="#7cc4f0" stroke="${INK}" stroke-width="2.5"/>`,
  party: star(L, 140, 14) + star(R, 140, 14) + `<path d="M79 158h42q-2 26-21 26t-21-26Z" fill="#6d0b35" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/><path d="M90 178q10-9 20 0-10 7-20 0Z" fill="#ff7aa8"/>`,
  sleep: line(`M${L - 9} 141q9 8 18 0`, 5) + line(`M${R - 9} 141q9 8 18 0`, 5) + `<ellipse cx="100" cy="165" rx="5" ry="6" fill="#6d0b35" stroke="${INK}" stroke-width="3.4"/>`,
}
const AROUND: Record<Mood, string> = {
  hello: '', ask: '',
  right: puff(28, 44, .8, 30) + puff(172, 40, .85, 80) + puff(56, 18, .65, 10) + puff(146, 14, .7, 140),
  wrong: puff(24, 200, .72, 20) + puff(176, 201, .72, 90) + puff(47, 209, .5, 50),
  party: puff(28, 76, .8, 30) + puff(172, 72, .8, 80) + puff(52, 26, .8, 10) + puff(150, 24, .85, 140) + puff(100, 14, .7, 60) + star(26, 34, 11) + star(176, 30, 11) + star(18, 120, 8) + star(184, 118, 8),
  sleep: ['M158 58h13l-13 15h13', 'M172 28h17l-17 20h17'].map((d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
}
const RIM: Partial<Record<Mood, number>> = { right: 76, party: 74, sleep: 92 }
const TILT: Partial<Record<Mood, number>> = { wrong: -7, ask: 5, sleep: 6 }

/** The drawing, in a 200 by 222 box. The styles show the light outline, `halo`, where the background is dark. `around` adds the flying popcorn. */
export function draw(mood: Mood, around = true): string {
  const pops = HEAP.slice(0, mood === 'wrong' ? 5 : 8).map(([x, y, s, r = 0]) => [x, (RIM[mood] ?? 88) + y, s, r] as const)
  const halo = `<g class="halo" fill="#fff6e0" stroke="#fff6e0" stroke-width="13" stroke-linejoin="round"><path d="${TUB}"/>${pops
    .map(([x, y, s, r]) => `<path d="${PUFF}" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`)
    .join('')}</g>`
  const id = `tub-${mood}`
  return `<g transform="rotate(${TILT[mood] ?? 0} 100 200)">${halo}${pops.map((p) => puff(...p)).join('')}<clipPath id="${id}"><path d="${TUB}"/></clipPath><path d="${TUB}" fill="#fff"/><g clip-path="url(#${id})"><path d="M62 85h17l5 130H70ZM92 85h17v130H92ZM122 85h17l-8 130h-14Z" fill="${PINK}"/><path d="M128 80h60v140h-74Z" fill="${INK}" opacity=".1"/></g><path d="${TUB}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/><ellipse cx="100" cy="150" rx="42" ry="36" fill="#fff"/>${FACES[mood]}</g>${around ? AROUND[mood] : ''}`
}
