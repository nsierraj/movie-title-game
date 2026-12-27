// One-time import: starter-catalog-20-movies.md → catalog/movies.yaml (T039).
// Usage: node scripts/import-starter-catalog.ts [--in <markdown>] [--out <yaml>]
// Refuses to overwrite. Contract: contracts/catalog-schema.md, "Import from the starter markdown".
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { stringify } from 'yaml'
import { parseStarterCatalog, statusTable } from '../src/catalog/import-starter.ts'
import { CatalogSchema } from '../src/catalog/schema.ts'

const root = resolve(import.meta.dirname, '..')

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const inPath = resolve(root, argValue('--in') ?? 'docs/archive/starter-catalog-20-movies.md')
const outPath = resolve(root, argValue('--out') ?? 'catalog/movies.yaml')

function fail(message: string): never {
  console.error(`ERROR ${message}`)
  process.exit(1)
}

if (existsSync(outPath)) fail(`${outPath} already exists; the import runs once and never overwrites`)
if (!existsSync(inPath)) fail(`${inPath} not found`)

let records
try {
  records = parseStarterCatalog(readFileSync(inPath, 'utf8'))
} catch (err) {
  fail((err as Error).message)
}

const check = CatalogSchema.safeParse(records)
if (!check.success) {
  fail(check.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n      '))
}

const header = [
  '# Source of truth for the catalog. Imported once from starter-catalog-20-movies.md.',
  '# Format: specs/001-classic-mode-prototype/contracts/catalog-schema.md',
  '# Check alsoValid, pinned, rating and genre, then run `npm run catalog`.',
  '',
].join('\n')

mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, header + stringify(records, { lineWidth: 0 }))
console.log(statusTable(records))
console.log(`\nWrote ${records.length} records to ${outPath}`)
