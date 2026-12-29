// Decade and rating filters (specs/005-filters). The browser counts with these; the Worker deals with them.
import type { GameConfig, PlayableMovie, Rating } from './types.ts'

export const RATINGS: readonly Rating[] = ['G', 'PG', 'PG-13', 'R', 'NR']

/** What the player picked. An empty list means any. `decades` holds ids from config. */
export type FilterChoice = { decades: string[]; ratings: Rating[] }
export const NO_FILTER: FilterChoice = { decades: [], ratings: [] }

/** What a round stores: years instead of ids, so a config change can't alter a run (research R1). */
export type RoundFilter = { years: [number, number][]; ratings: Rating[] }

/** Decade id → rating → number of approved movies. */
export type MovieCounts = Record<string, Partial<Record<Rating, number>>>

type Config = Pick<GameConfig, 'filters'>
type Movie = Pick<PlayableMovie, 'year' | 'rating'>

const yearsOf = (d: GameConfig['filters']['decades'][number]): [number, number] => [d.from ?? 0, d.to ?? 9999]
const within = (year: number, [from, to]: [number, number]) => year >= from && year <= to

export const decadesOf = (year: number, { filters }: Config) => filters.decades.filter((d) => within(year, yearsOf(d))).map((d) => d.id)

export function toRoundFilter(choice: FilterChoice, { filters }: Config): RoundFilter {
  return { years: filters.decades.filter((d) => choice.decades.includes(d.id)).map(yearsOf), ratings: choice.ratings }
}

export function matches(movie: Movie, f: RoundFilter): boolean {
  return (
    (f.years.length === 0 || f.years.some((y) => within(movie.year, y))) && (f.ratings.length === 0 || f.ratings.includes(movie.rating))
  )
}

export function countMovies(movies: readonly Movie[], config: Config): MovieCounts {
  const counts: MovieCounts = Object.fromEntries(config.filters.decades.map((d) => [d.id, {}]))
  for (const m of movies) for (const id of decadesOf(m.year, config)) counts[id][m.rating] = (counts[id][m.rating] ?? 0) + 1
  return counts
}

export function countMatching(counts: MovieCounts, { decades, ratings }: FilterChoice): number {
  let n = 0
  for (const [decade, byRating] of Object.entries(counts)) {
    if (decades.length > 0 && !decades.includes(decade)) continue
    for (const r of RATINGS) if (ratings.length === 0 || ratings.includes(r)) n += byRating[r] ?? 0
  }
  return n
}

/** A choice from outside, or null if its shape is wrong or it names an option that doesn't exist (research R4). */
export function parseChoice(raw: unknown, { filters }: Config): FilterChoice | null {
  const { decades, ratings } = (raw ?? {}) as { decades?: unknown; ratings?: unknown }
  if (!Array.isArray(decades) || !Array.isArray(ratings)) return null
  const known = filters.decades.map((d) => d.id)
  if (!decades.every((d) => known.includes(d)) || !ratings.every((r) => RATINGS.includes(r))) return null
  return { decades, ratings }
}
