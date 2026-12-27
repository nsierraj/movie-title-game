// Build-time only. One-time import of starter-catalog-20-movies.md into MovieRecord[].
// Contract: contracts/catalog-schema.md, "Import from the starter markdown (one time)".
import { normalize } from '../game/normalize.ts'
import type { Difficulty, GenreKey, MovieRecord, Rating, SourceType, Status, WrongOptions } from '../game/types.ts'
import { GENRE_KEYS } from './schema.ts'

/** alsoValid and pinned cannot be read from prose; the contract lists these starter cases. */
const SEEDS: Record<string, Partial<Pick<MovieRecord, 'alsoValid' | 'pinned'>>> = {
  'the-fast-and-the-furious-2001': { alsoValid: { es: ['Rápidos y furiosos'], en: [] } },
  'home-alone-1990': { alsoValid: { es: [], en: ['Alone at Home'] } },
  'some-like-it-hot-1959': { alsoValid: { es: ['Algunos prefieren quemarse', 'Con faldas y a lo loco'], en: [] } },
  'silver-linings-playbook-2012': { alsoValid: { es: ['El lado luminoso de la vida'], en: [] } },
  'eternal-sunshine-of-the-spotless-mind-2004': { pinned: ['literal', 'invented'] },
}

const ROW_TYPES: Record<string, SourceType> = {
  'similar movie': 'similar',
  literal: 'literal',
  "spain's title": 'spain',
  invented: 'invented',
}

const RATINGS: readonly Rating[] = ['G', 'PG', 'PG-13', 'R', 'NR']
const LEVELS: readonly Difficulty[] = ['easy', 'medium', 'hard']

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.replace(/\*\*/g, '').trim())

const hasDrop = (line: string) => /\bdrop\b/i.test(line)

type Overview = { original: string; year: number; mexico: string; spain: string }

function parseOverview(lines: string[]): Map<number, Overview> {
  const rows = new Map<number, Overview>()
  const start = lines.findIndex((l) => l.trim() === '## Overview')
  if (start < 0) throw new Error('no "## Overview" section')
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break
    const c = cells(line)
    if (!/^\d+$/.test(c[0] ?? '')) continue
    const m = /^(.*) \((\d{4})\)$/.exec(c[1])
    if (!m) throw new Error(`overview row ${c[0]}: expected "Title (YYYY)", got "${c[1]}"`)
    rows.set(Number(c[0]), { original: m[1].trim(), year: Number(m[2]), mexico: c[2], spain: c[3] })
  }
  return rows
}

export function parseStarterCatalog(markdown: string): MovieRecord[] {
  const lines = markdown.split(/\r?\n/)
  const overview = parseOverview(lines)
  const records: MovieRecord[] = []

  const headings = lines.flatMap((l, i) => (/^### \d+\. /.test(l) ? [i] : []))
  for (const [k, h] of headings.entries()) {
    const nextHeading = headings[k + 1] ?? lines.length
    const nextSection = lines.findIndex((l, i) => i > h && l.startsWith('## '))
    const end = Math.min(nextHeading, nextSection < 0 ? lines.length : nextSection)
    const body = lines.slice(h + 1, end)
    const heading = lines[h]
    const n = Number(/^### (\d+)\./.exec(heading)![1])
    const ov = overview.get(n)
    if (!ov) throw new Error(`section ${n} has no overview row`)
    const id = `${slugify(ov.original)}-${ov.year}`
    const fail = (msg: string): never => {
      throw new Error(`${id}: ${msg}`)
    }

    // Meta line: `1990 · Comedy · PG · Easy`
    const metaLine = body.find((l) => /^\d{4} · /.test(l)) ?? fail('no meta line')
    const [yearText, genreText, ratingText, levelText] = metaLine.split('·').map((s) => s.trim())
    const genre = genreText.toLowerCase() as GenreKey
    if (!GENRE_KEYS.includes(genre)) fail(`unknown genre "${genreText}"`)
    const rating = (ratingText === 'Pre-1968' ? 'NR' : ratingText) as Rating
    if (!RATINGS.includes(rating)) fail(`unknown rating "${ratingText}"`)
    const difficulty = levelText.toLowerCase() as Difficulty
    if (!LEVELS.includes(difficulty)) fail(`unknown level "${levelText}"`)

    // Choice table.
    const startEn: WrongOptions = { similar: null, literal: null, spain: null, invented: null }
    const startEs: WrongOptions = { similar: null, literal: null, spain: null, invented: null }
    let rightEn: string | undefined
    for (const line of body.filter((l) => l.startsWith('|'))) {
      const [label, enCell, esCell] = cells(line)
      const key = label.toLowerCase()
      if (key === 'right answer') rightEn = enCell
      const type = ROW_TYPES[key]
      if (!type) continue
      startEn[type] = enCell === 'None' ? null : enCell
      startEs[type] = esCell === 'None' ? null : esCell
    }
    if (rightEn === undefined) fail('no "Right answer" row')
    if (rightEn !== ov.mexico) fail(`overview Mexico title "${ov.mexico}" differs from Right answer "${rightEn}"`)

    // Sources line.
    const sourcesLine = body.find((l) => l.startsWith('Sources for Mexico:')) ?? ''
    const sources = [...sourcesLine.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => ({ label: m[1], url: m[2] }))

    // Status: [x] approves; "drop" only on the heading or the Approved line.
    const approvedLine = body.find((l) => /^- \[[ xX]\] Approved/.test(l)) ?? fail('no "- [ ] Approved" line')
    const checked = /^- \[[xX]\]/.test(approvedLine)
    const dropped = hasDrop(heading) || hasDrop(approvedLine)
    if (checked && dropped) fail('marked both approved and drop')
    const status: Status = dropped ? 'dropped' : checked ? 'approved' : 'draft'

    // Prose notes: everything that is not the meta line, table, sources or checkbox.
    const notes = body
      .filter((l) => l.trim() !== '' && l !== metaLine && !l.startsWith('|') && !l.startsWith('Sources for Mexico:') && l !== approvedLine)
      .join('\n')

    const seed = SEEDS[id] ?? {}
    const record: MovieRecord = {
      id,
      status,
      year: Number(yearText),
      genre,
      rating,
      difficulty,
      titles: {
        original: ov.original,
        mexico: ov.mexico,
        spain: normalize(ov.spain) === normalize(ov.original) ? null : ov.spain,
      },
      alsoValid: seed.alsoValid ?? { es: [], en: [] },
      startEn,
      startEs,
      pinned: seed.pinned ?? [],
      sources,
      ...(notes ? { notes } : {}),
    }
    records.push(record)
  }
  return records
}

export function statusTable(records: MovieRecord[]): string {
  const w = Math.max(...records.map((r) => r.id.length), 2)
  const rows = records.map((r) => `${r.id.padEnd(w)}  ${r.status.padEnd(8)}  ${r.difficulty.padEnd(6)}  ${r.sources.length}`)
  return [`${'id'.padEnd(w)}  status    level   sources`, ...rows].join('\n')
}
