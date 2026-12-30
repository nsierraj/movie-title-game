// The review tool's rules (specs/009-review-tool). Never import this from the game.
import { sameData } from './equal.ts'
import { isMap, isSeq, parse, parseDocument } from 'yaml'
import type { GameConfig, Issue, MovieRecord } from '../game/types.ts'
import { runReleaseCheck, type LocaleKeys } from './release-check.ts'

/** What stops this movie from being approved, or is worth a look. The release check, run on it alone. */
export function movieIssues(record: MovieRecord, config: GameConfig, keys: LocaleKeys): Issue[] {
  const { errors, warnings } = runReleaseCheck([{ ...record, status: 'approved' }], config, keys)
  const aboutIt = (i: Issue) => i.id === record.id || (i.code === 'RC-01' && i.message.startsWith('catalog '))
  return [...errors, ...warnings].filter(aboutIt)
}

/** What stops the whole catalog from being released, apart from single movies. */
export function catalogProblems(records: MovieRecord[], config: GameConfig, keys: LocaleKeys): string[] {
  return runReleaseCheck(records, config, keys).errors.filter((i) => !i.id).map((i) => i.message)
}

/** Where a movie's lines start and end in the file. */
function linesOf(text: string, id: string): [start: number, end: number] {
  const { contents } = parseDocument(text)
  const items = isSeq(contents) ? contents.items : []
  const index = items.findIndex((item) => isMap(item) && String(item.get('id')) === id)
  if (index < 0) throw new Error(`No movie ${id} in the file`)
  const lineStart = (i: number) => text.lastIndexOf('\n', (items[i] as { range: [number, number, number] }).range[0]) + 1
  const start = lineStart(index)
  const lines = text.slice(start, index + 1 < items.length ? lineStart(index + 1) : undefined)
  // Comments at the margin after a movie introduce the next one.
  return [start, start + lines.replace(/(?<=\n)(?:#.*\n|\n)*$/, '').length]
}

const isFields = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The file with one movie changed and every other character as it was. */
export function replaceMovie(text: string, record: MovieRecord): string {
  const [start, end] = linesOf(text, record.id)
  const doc = parseDocument(text.slice(start, end))

  /** Only fields that differ are touched, so the rest of the movie keeps its quotes and comments. */
  function update(path: (string | number)[], from: unknown, to: unknown) {
    if (sameData(from, to)) return
    if (to === undefined) doc.deleteIn(path)
    else if (isFields(from) && isFields(to)) for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) update([...path, key], from[key], to[key])
    else doc.setIn(path, doc.createNode(to))
  }
  const [before] = doc.toJS() as MovieRecord[]
  if (sameData(before, record)) return text
  update([0], before, record)

  const result = text.slice(0, start) + doc.toString({ lineWidth: 0, flowCollectionPadding: false }) + text.slice(end)
  const expected = (parse(text) as MovieRecord[]).map((r) => (r.id === record.id ? record : r))
  if (!sameData(parse(result), expected)) throw new Error('The file would not read back the same. Nothing was saved.')
  return result
}
