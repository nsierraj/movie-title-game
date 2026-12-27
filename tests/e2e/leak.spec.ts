import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { fixture } from './helpers.ts'

// FR-013: draft and dropped titles never ship. The webServer has just run `build:fixture`.
const dist = new URL('../../dist/', import.meta.url).pathname

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

test('no draft or dropped title appears in dist/ (FR-013)', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'reads files only; one project is enough')
  const shipped = files(dist)
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))

  const approvedText = new Set(fixture.filter((r) => r.status === 'approved').flatMap(strings))
  const hidden = fixture.filter((r) => r.status !== 'approved')
  expect(hidden.length).toBeGreaterThan(0)

  for (const r of hidden) {
    for (const title of [r.titles.original, r.titles.mexico]) {
      if (approvedText.has(title)) continue
      expect(shipped.includes(title), `${r.id} (${r.status}): "${title}" found in dist/`).toBe(false)
    }
  }
})
