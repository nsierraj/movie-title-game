// Performance budget (research R10): gzipped JS in dist/assets must total 50 KB or less,
// and build-time-only code (zod, yaml) must never ship.
// Usage: npm run size (after a build)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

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

for (const p of problems) console.error(`ERROR ${p}`)
if (problems.length > 0) process.exit(1)
console.log(`✔ ${(total / 1024).toFixed(2)} KB of 50 KB gzipped JS; no build-time code in dist/`)
