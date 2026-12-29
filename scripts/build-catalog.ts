// Runs the release check (RC-01 to RC-13) and, only if it passes, writes
// src/generated/{catalog,config}.json with approved records only.
// Usage: node scripts/build-catalog.ts [--catalog <path>] [--fixture]
// --fixture downgrades only RC-02 and RC-13's minimum to a warning; never pass it for a release build.
// Contract: specs/001-classic-mode-prototype/contracts/release-check.md
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parse } from 'yaml'
import { formatIssue, runReleaseCheck } from '../src/catalog/release-check.ts'
import { en } from '../src/i18n/en.ts'
import { es } from '../src/i18n/es.ts'

const root = resolve(import.meta.dirname, '..')

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const catalogPath = resolve(root, argValue('--catalog') ?? 'catalog/movies.yaml')
const configPath = resolve(root, 'config/game.yaml')

if (!existsSync(catalogPath)) {
  console.error(`ERROR RC-01 catalog file not found: ${catalogPath}`)
  console.error('Use `npm run catalog:fixture` for development, or run the one-time import (T040).')
  process.exit(1)
}

function readYaml(path: string): unknown {
  try {
    return parse(readFileSync(path, 'utf8'))
  } catch (err) {
    console.error(`ERROR RC-01 ${path}: ${(err as Error).message}`)
    process.exit(1)
  }
}

const result = runReleaseCheck(readYaml(catalogPath), readYaml(configPath), {
  en: Object.keys(en),
  es: Object.keys(es),
}, { fixture: process.argv.includes('--fixture') })

for (const w of result.warnings) console.warn(formatIssue(w))
for (const e of result.errors) console.error(formatIssue(e))

if (result.playable === null || result.config === null) {
  console.error(result.summary)
  process.exit(1)
}

const outDir = resolve(root, 'src/generated')
mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'catalog.json'), JSON.stringify(result.playable, null, 2) + '\n')
writeFileSync(resolve(outDir, 'config.json'), JSON.stringify(result.config, null, 2) + '\n')

const rel = catalogPath.startsWith(root) ? catalogPath.slice(root.length + 1) : catalogPath
console.log(`${result.summary} (${rel})`)
