// The release check's findings in plain words, and what changed since the last release.
import { sameData } from '../src/catalog/equal.ts'
import type { Issue, IssueCode, MovieRecord, SourceType, Status } from '../src/game/types.ts'
import { toForm, toRecord } from './form.ts'

export const TYPE_NAMES: Record<SourceType, string> = {
  similar: 'Similar movie',
  literal: 'Literal translation',
  spain: "Spain's title",
  invented: 'Invented',
}
export const STATUS_NAMES: Record<Status, string> = { draft: 'Draft', approved: 'In the game', dropped: 'Rejected' }

const FIELDS: [RegExp, string][] = [
  [/^titles\.original/, 'Original title'],
  [/^titles\.mexico/, 'Mexican title'],
  [/^titles\.spain/, "Spain's title"],
  [/^year/, 'Year'],
  [/^sources/, 'Sources'],
  [/^tmdbId/, 'TMDB ID'],
]

function field(message: string): string {
  const rest = message.replace(/^catalog 0\.?/, '')
  if (rest.includes('must differ')) return 'The original and Mexican titles are the same, so there is nothing to guess.'
  if (rest.includes('must be https')) return 'Each source needs a full address that starts with https://.'
  const name = FIELDS.find(([start]) => start.test(rest))?.[1]
  return name ? `${name} is missing or not valid.` : rest
}

const quoted = (message: string) => message.match(/"(.+)"/)?.[1] ?? ''
const WORDS: Partial<Record<IssueCode, (message: string) => string>> = {
  'RC-01': field,
  'RC-03': () => 'It needs at least two sources.',
  'RC-04': (m) => `The wrong choice “${quoted(m)}” is the right answer.`,
  'RC-05': (m) => `The wrong choice “${quoted(m)}” is listed as also right.`,
  'RC-06': (m) => `Spain has no title of its own here, so the Spain choice “${quoted(m)}” must be empty.`,
  'RC-07': (m) => `There are only ${m.match(/\d+/)?.[0]} different wrong choices, and a question needs 3.`,
  'RC-08': (m) => `“${TYPE_NAMES[quoted(m) as SourceType] ?? quoted(m)}” is always shown, but it has no text.`,
  'RC-09': () => 'This genre has no name in the game yet.',
  'RC-11': (m) => `The right answer stands out by its length: ${m.match(/[\d.]+×/)?.[0]} the average of the wrong ones.`,
  'RC-13': () => "This year isn't in exactly one of the game's decade filters.",
}

export function explain(issue: Issue): string {
  const where = issue.start === 'en' ? 'Starting in English: ' : issue.start === 'es' ? 'Starting in Spanish: ' : ''
  return where + (WORDS[issue.code]?.(issue.message) ?? issue.message)
}

/** `easy: 59 approved, 60 required (short 1)` as a sentence. */
export function explainProblem(message: string): string {
  const [, group, have, need] = message.match(/^(?:decade )?(\S+): (\d+) approved, (\d+) required/) ?? []
  return group ? `${group}: ${have} movies, and the game needs at least ${need}.` : message
}

/** Fields as the form writes them, so a missing and an empty one count as the same. */
const plain = (r: MovieRecord) => toRecord(toForm(r))
export const sameMovie = (a: MovieRecord, b: MovieRecord) => sameData(plain(a), plain(b))

export function changesSince(base: MovieRecord[], now: MovieRecord[]): { id: string; what: string }[] {
  const old = new Map(base.map((r) => [r.id, r]))
  return now.flatMap((r) => {
    const was = old.get(r.id)
    if (!was) return [{ id: r.id, what: r.status === 'approved' ? 'new, approved' : `new, ${STATUS_NAMES[r.status].toLowerCase()}` }]
    if (sameMovie(was, r)) return []
    if (was.status === r.status) return [{ id: r.id, what: 'edited' }]
    return [{ id: r.id, what: { approved: 'approved', dropped: 'rejected', draft: 'back to draft' }[r.status] }]
  })
}
