// Validates the catalog and config, runs the per-record choice checks, and writes
// src/generated/{catalog,config}.json with approved records only.
// Usage: node scripts/build-catalog.ts [--catalog <path>]
// Contract: specs/001-classic-mode-prototype/contracts/release-check.md
// Full release check (RC-02, RC-03, RC-09, RC-10, summary) is added in US3 (T037/T038).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parse } from 'yaml'
import { CatalogSchema, GameConfigSchema } from '../src/catalog/schema.ts'
import { buildChoiceOptions } from '../src/game/choices.ts'
import type { Issue, MovieRecord, PlayableMovie } from '../src/game/types.ts'

const root = resolve(import.meta.dirname, '..')

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag)
  return i >= 0 ? process.argv[i + 1] : undefined
}

function fail(lines: string[]): never {
  for (const line of lines) console.error(line)
  process.exit(1)
}

function formatIssue(i: Issue): string {
  const level = i.level === 'error' ? 'ERROR' : 'WARN '
  const where = [i.id, i.start ? `[start=${i.start}]` : ''].filter(Boolean).join(' ')
  return `${level} ${i.code} ${where} ${i.message}`.replace(/\s+/g, ' ').trim()
}

const catalogPath = resolve(root, argValue('--catalog') ?? 'catalog/movies.yaml')
const configPath = resolve(root, 'config/game.yaml')

if (!existsSync(catalogPath)) {
  fail([
    `ERROR RC-01 catalog file not found: ${catalogPath}`,
    'Use `npm run catalog:fixture` for development, or run the one-time import (T040).',
  ])
}

const parsedCatalog = CatalogSchema.safeParse(parse(readFileSync(catalogPath, 'utf8')))
const parsedConfig = GameConfigSchema.safeParse(parse(readFileSync(configPath, 'utf8')))
const schemaErrors: string[] = []
if (!parsedCatalog.success) {
  for (const issue of parsedCatalog.error.issues) {
    schemaErrors.push(`ERROR RC-01 catalog ${issue.path.join('.')}: ${issue.message}`)
  }
}
if (!parsedConfig.success) {
  for (const issue of parsedConfig.error.issues) {
    schemaErrors.push(`ERROR RC-01 config ${issue.path.join('.')}: ${issue.message}`)
  }
}
if (!parsedCatalog.success || !parsedConfig.success) fail(schemaErrors)

const records: MovieRecord[] = parsedCatalog.data
const config = parsedConfig.data
const approved = records.filter((r) => r.status === 'approved')

const issues: Issue[] = []
for (const movie of approved) {
  for (const start of ['en', 'es'] as const) {
    const { errors, warnings } = buildChoiceOptions(movie, start, config)
    issues.push(...errors, ...warnings)
  }
}

const errors = issues.filter((i) => i.level === 'error')
const warnings = issues.filter((i) => i.level === 'warning')
for (const w of warnings) console.warn(formatIssue(w))
if (errors.length > 0) fail(errors.map(formatIssue))

const playable: PlayableMovie[] = approved.map((r) => ({
  id: r.id,
  year: r.year,
  genre: r.genre,
  difficulty: r.difficulty,
  titles: r.titles,
  alsoValid: r.alsoValid,
  startEn: r.startEn,
  startEs: r.startEs,
  pinned: r.pinned,
}))

const outDir = resolve(root, 'src/generated')
mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'catalog.json'), JSON.stringify(playable, null, 2) + '\n')
writeFileSync(resolve(outDir, 'config.json'), JSON.stringify(config, null, 2) + '\n')

const rel = catalogPath.startsWith(root) ? catalogPath.slice(root.length + 1) : catalogPath
console.log(`✔ ${playable.length} approved from ${rel} · ${errors.length} errors · ${warnings.length} warnings`)
