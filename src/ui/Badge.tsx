import { BADGE_ART } from './badge-art.ts'

const medal = (color: string, lights: string) =>
  `<circle cx="48" cy="48" r="45" fill="${color}" stroke="#211a2c" stroke-width="3"/><circle cx="48" cy="48" r="39" fill="none" stroke="${lights}" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 10.2"/>`
const LOCK =
  '<circle cx="78" cy="78" r="15" fill="#5d5468" stroke="#fff" stroke-width="3"/><path d="M71.5 77h13v9h-13ZM74 77v-3a4 4 0 0 1 8 0v3" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>'

/** A badge's picture: a sign with its lights on, or gray and locked until it's earned. The name goes beside it. */
export function Badge({ id, earned }: { id: string; earned: boolean }) {
  const [color, icon] = BADGE_ART[id] ?? ['#5d5468', '']
  const drawn = earned
    ? medal(color, color === '#ffc21a' ? '#fff' : '#ffe08a') + icon
    : `<g opacity=".4">${medal('#cfc8d6', '#fff')}${icon}</g>${LOCK}`
  // Fixed drawings from this repository, never text from a player.
  return <svg class={earned ? 'badge-picture' : 'badge-picture is-locked'} viewBox="0 0 96 96" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawn }} />
}
