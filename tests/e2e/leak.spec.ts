import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { fixture, next } from './helpers.ts'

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

test('no approved title appears in dist/ either: answers live only on the server (step 2)', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'reads files only; one project is enough')
  const shipped = files(dist)
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
  for (const r of fixture.filter((m) => m.status === 'approved')) {
    for (const title of [r.titles.original, r.titles.mexico]) {
      expect(shipped.includes(title), `${r.id}: "${title}" found in dist/`).toBe(false)
    }
  }
})

test('no API response before a lock marks the answer or carries es-ES', async ({ page }) => {
  const preLock: { path: string; body: unknown }[] = []
  page.on('response', async (res) => {
    const url = new URL(res.url())
    if (url.port !== '8787' || res.request().method() !== 'POST') return
    if (['/v1/session', '/v1/rounds', '/v1/rounds/next'].includes(url.pathname)) {
      preLock.push({ path: url.pathname, body: await res.json().catch(() => null) })
    }
  })
  await page.goto('./?seed=21')
  await page.getByLabel('English', { exact: true }).check()
  await page.getByRole('button', { name: /^(Play|Jugar)$/ }).click()
  for (let i = 0; i < 10; i++) {
    await page.getByTestId('choice').first().click()
    await next(page)
  }
  await expect(page.getByTestId('results')).toBeVisible()
  const questions = preLock.flatMap((r) => {
    const b = r.body as { question?: unknown; current?: { question?: unknown }; choices?: unknown } | null
    if (!b) return []
    if (r.path === '/v1/rounds') return [b]
    if (r.path === '/v1/session') return b.current?.question ? [b.current.question] : []
    return b.question ? [b.question] : []
  })
  expect(questions).toHaveLength(10)
  for (const q of questions) {
    const text = JSON.stringify(q)
    expect(text).not.toContain('es-ES')
    expect(text).not.toMatch(/"(correct|correctIdx|types|titles|movieId|difficulty)"/)
  }
})
