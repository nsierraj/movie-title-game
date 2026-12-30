// The movie as text fields, and back. Empty text is null, and a list has one title per line.
import { SOURCE_TYPES, type MovieRecord, type Source, type SourceType, type WrongOptions } from '../src/game/types.ts'

export type WrongFields = Record<SourceType, string>
export type Form = Omit<MovieRecord, 'year' | 'titles' | 'alsoValid' | 'startEn' | 'startEs' | 'notes' | 'tmdbId'> & {
  year: string
  original: string
  mexico: string
  spain: string
  alsoEs: string
  alsoEn: string
  startEn: WrongFields
  startEs: WrongFields
  notes: string
  tmdbId: string
  /** The file has an empty `tmdbId`, which stays. */
  emptyTmdbId: boolean
}

const wrongFields = (w: WrongOptions) => Object.fromEntries(SOURCE_TYPES.map((t) => [t, w[t] ?? ''])) as WrongFields
const wrongOptions = (w: WrongFields) => Object.fromEntries(SOURCE_TYPES.map((t) => [t, w[t].trim() || null])) as WrongOptions
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)
const number = (text: string) => (text.trim() === '' ? NaN : Number(text))

export function toForm(r: MovieRecord): Form {
  return {
    ...structuredClone(r),
    year: String(r.year),
    original: r.titles.original,
    mexico: r.titles.mexico,
    spain: r.titles.spain ?? '',
    alsoEs: r.alsoValid.es.join('\n'),
    alsoEn: r.alsoValid.en.join('\n'),
    startEn: wrongFields(r.startEn),
    startEs: wrongFields(r.startEs),
    notes: r.notes ?? '',
    tmdbId: r.tmdbId ? String(r.tmdbId) : '',
    emptyTmdbId: r.tmdbId === null,
  }
}

export function toRecord(f: Form): MovieRecord {
  const sources: Source[] = f.sources.map((s) => ({ label: s.label.trim(), url: s.url.trim() })).filter((s) => s.label || s.url)
  return {
    id: f.id,
    status: f.status,
    year: number(f.year),
    genre: f.genre,
    rating: f.rating,
    difficulty: f.difficulty,
    titles: { original: f.original.trim(), mexico: f.mexico.trim(), spain: f.spain.trim() || null },
    alsoValid: { es: lines(f.alsoEs), en: lines(f.alsoEn) },
    startEn: wrongOptions(f.startEn),
    startEs: wrongOptions(f.startEs),
    pinned: SOURCE_TYPES.filter((t) => f.pinned.includes(t)),
    sources,
    ...(f.notes.trim() && { notes: f.notes.trim() }),
    ...(f.tmdbId.trim() ? { tmdbId: number(f.tmdbId) } : f.emptyTmdbId && { tmdbId: null }),
  }
}
