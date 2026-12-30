// Performance budget (research R10): gzipped JS in dist/assets must total 50 KB or less,
// and build-time-only code (zod, yaml) must never ship.
// Step 2 no-leak check: no original or Mexican title from src/generated/catalog.json (the catalog
// this build was made with) may appear in dist/. Answers live only on the server. The one exception:
// interface text that is or contains a title (the badge "Lost in Translation", "Unidos" in "Estados
// Unidos") may appear once per use. Images are skipped: their bytes can spell a short title.
// Usage: npm run size (after a build)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { en } from '../src/i18n/en.ts'
import { es } from '../src/i18n/es.ts'

const root = resolve(import.meta.dirname, '..')
const dist = resolve(root, 'dist')
const BUDGET = 50 * 1024
const FORBIDDEN = ['ZodError', 'YAMLParseError']

if (!existsSync(dist)) {
  console.error('ERROR dist/ not found. Run `npm run build` or `npm run build:fixture` first.')
  process.exit(1)
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}

const all = files(dist)
const problems: string[] = []

let total = 0
for (const f of all.filter((p) => p.startsWith(join(dist, 'assets')) && p.endsWith('.js'))) {
  const size = gzipSync(readFileSync(f)).length
  total += size
  console.log(`${(size / 1024).toFixed(2).padStart(7)} KB gz  ${relative(root, f)}`)
}
if (total > BUDGET) problems.push(`JS is ${(total / 1024).toFixed(2)} KB gzipped; the budget is 50 KB`)

for (const f of all) {
  const text = readFileSync(f, 'utf8')
  for (const word of FORBIDDEN) {
    if (text.includes(word)) problems.push(`${relative(root, f)} contains "${word}" (build-time-only code shipped)`)
  }
}

const catalogPath = resolve(root, 'src/generated/catalog.json')
if (existsSync(catalogPath)) {
  const catalog = JSON.parse(readFileSync(catalogPath, 'utf8')) as { id: string; titles: { original: string; mexico: string } }[]
  const shipped = all
    .filter((f) => !f.endsWith('.png'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
  const interfaceText = [...Object.values(en), ...Object.values(es)].join('\n')
  const uses = (text: string, title: string) => text.split(title).length - 1
  for (const m of catalog) {
    for (const title of [m.titles.original, m.titles.mexico]) {
      if (uses(shipped, title) > uses(interfaceText, title)) problems.push(`dist/ contains the title "${title}" (${m.id})`)
    }
  }
  if (!problems.some((p) => p.includes('contains the title'))) console.log(`✔ none of ${catalog.length} movies' titles in dist/`)
}

for (const p of problems) console.error(`ERROR ${p}`)
if (problems.length > 0) process.exit(1)
console.log(`✔ ${(total / 1024).toFixed(2)} KB of 50 KB gzipped JS; no build-time code in dist/`)
