// The catalog review tool (specs/009-review-tool), each test with its own server and files.
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { parse, stringify } from 'yaml'
import type { MovieRecord } from '../../src/game/types.ts'
import { config, fixture } from './helpers.ts'

const root = new URL('../../', import.meta.url).pathname
const DRAFTS = ['home-alone-1990', 'die-hard-1988', 'airplane-1980']

type Tool = { url: string; file: string; text: () => string; movie: (id: string) => MovieRecord }

/** The fixture catalog with three drafts, and minimums it meets without them. */
const test = base.extend<{ tool: Tool }>({
  tool: async ({ page }, use) => {
    const dir = mkdtempSync(join(tmpdir(), 'review-'))
    const file = join(dir, 'movies.yaml')
    // Written like the real catalog, and without the fixture's own drafts.
    const write = (path: string, status: (r: MovieRecord) => MovieRecord['status']) =>
      writeFileSync(path, stringify(fixture.map((r) => ({ ...r, status: status(r) })), { lineWidth: 0, aliasDuplicateObjects: false }))
    const released = (r: MovieRecord) => (r.status === 'draft' ? 'dropped' : r.status)
    write(join(dir, 'base.yaml'), released)
    write(file, (r) => (DRAFTS.includes(r.id) ? 'draft' : released(r)))
    const cfg = structuredClone(config)
    cfg.release.minPerDifficulty = { easy: 4, medium: 4, hard: 3 }
    cfg.filters.decades = [{ id: '1990s' }] // any year
    writeFileSync(join(dir, 'game.yaml'), stringify(cfg))

    const args = ['scripts/review.ts', '--catalog', file, '--base', join(dir, 'base.yaml'), '--config', join(dir, 'game.yaml'), '--port', '0', '--no-open']
    const server: ChildProcess = spawn('node', args, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] })
    const url = await new Promise<string>((resolve, reject) => {
      server.stdout!.on('data', (d: Buffer) => {
        const found = /http:\/\/\S+/.exec(d.toString())
        if (found) resolve(found[0])
      })
      server.on('exit', (code) => reject(new Error(`review.ts exited with ${code}`)))
    })
    await page.goto(url)
    await expect(page.getByRole('heading', { name: 'Catalog review' })).toBeVisible()
    const now = () => readFileSync(file, 'utf8')
    await use({ url, file, text: now, movie: (id) => (parse(now()) as MovieRecord[]).find((r) => r.id === id)! })
    server.kill()
    rmSync(dir, { recursive: true })
  },
})

test.skip(({ isMobile }) => isMobile, 'a desktop tool')

const noViolations = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const heading = (page: Page) => page.getByRole('heading', { level: 2 })
const inList = (page: Page, title: string) => page.getByTestId('list').getByRole('button', { name: title })
/** Lines that differ, when both have as many. */
function changed(a: string, b: string): string[] {
  const [x, y] = [a.split('\n'), b.split('\n')]
  expect(y.length).toBe(x.length)
  return y.filter((line, i) => line !== x[i]).map((l) => l.trim())
}

test('approve one draft, reject one and skip one, by keyboard', async ({ page, tool }) => {
  const before = tool.text()
  await expect(page.getByTestId('list').getByRole('listitem')).toHaveCount(3)
  await inList(page, 'Home Alone').focus()
  await page.keyboard.press('Enter')
  await expect(heading(page)).toBeFocused()
  await expect(page.getByTestId('issues')).toContainText('Passes every check')
  const question = page.getByTestId('question-en')
  await expect(question.locator('.prompt')).toHaveText('Home Alone')
  await expect(question.getByRole('listitem')).toHaveCount(4)
  await expect(question.locator('.is-right')).toContainText('Mi pobre angelito')
  await expect(page.getByTestId('question-es').locator('.is-right')).toContainText('Home Alone')
  await expect(page.getByRole('link', { name: 'Open source 1' })).toHaveAttribute('href', /^https:/)
  await noViolations(page)

  await button(page, 'Approve').press('Enter')
  await expect(page.getByTestId('note')).toHaveText('Home Alone: approved.')
  await expect(heading(page)).not.toContainText('Home Alone') // the next draft
  await expect(heading(page)).toBeFocused()
  await inList(page, 'Die Hard').click()
  await button(page, 'Reject').click()
  await expect(page.getByTestId('list').getByRole('listitem')).toHaveCount(1)
  expect(changed(before, tool.text())).toEqual(['status: approved', 'status: dropped'])
  expect(tool.movie('airplane-1980').status).toBe('draft')

  await page.getByTestId('changes').locator('summary').click()
  await expect(page.getByTestId('changes').getByRole('listitem')).toHaveText(['Die Hard: rejected', 'Airplane!: back to draft'])
  await noViolations(page)
})

test('find a movie without accents, fix it with live checks, and save only that', async ({ page, tool }) => {
  const before = tool.text()
  await button(page, /^All/).click()
  await page.getByLabel('Search by any title').fill('RAPIDO y')
  await expect(page.getByTestId('list').getByRole('listitem')).toHaveCount(1)
  await inList(page, 'The Fast and the Furious').click()
  const mexico = page.getByLabel('Mexico', { exact: true })
  await expect(button(page, 'Save changes')).toHaveCount(0)

  await mexico.fill('Sin frenos en Los Ángeles') // one of its wrong choices
  await expect(page.getByTestId('issues')).toContainText('“Sin frenos en Los Ángeles” is the right answer')
  await expect(button(page, 'Save changes')).toBeDisabled()
  await noViolations(page)
  await mexico.fill('')
  await expect(page.getByTestId('issues')).toContainText('Mexican title is missing or not valid.')
  await expect(page.getByText('Fix the problems above')).toHaveCount(2)
  await mexico.fill('Rápido y muy furioso')
  await expect(page.getByTestId('question-en').locator('.is-right')).toContainText('Rápido y muy furioso')

  page.once('dialog', (d) => d.dismiss())
  await button(page, /^Drafts/).click()
  await page.getByLabel('Search by any title').fill('')
  await inList(page, 'Home Alone').click()
  await expect(heading(page)).toContainText('The Fast and the Furious') // stayed

  await button(page, 'Save changes').click()
  await expect(page.getByTestId('note')).toHaveText('The Fast and the Furious: changes saved.')
  expect(changed(before, tool.text())).toEqual(['mexico: Rápido y muy furioso'])
})

test('a draft without two sources can be saved but not approved', async ({ page, tool }) => {
  await inList(page, 'Home Alone').click()
  const count = tool.movie('home-alone-1990').sources.length
  for (let i = count; i > 1; i--) await button(page, `Remove source ${i}`).click()
  await expect(page.getByTestId('issues')).toContainText('at least two sources')
  await expect(button(page, 'Save and approve')).toBeDisabled()
  await button(page, 'Save changes').click()
  await expect(page.getByTestId('note')).toContainText('changes saved')
  expect(tool.movie('home-alone-1990').sources).toHaveLength(1)
  await button(page, 'Add a source').click()
  await page.getByLabel('Name 2').fill('Example')
  await page.getByLabel('Address 2').fill('https://example.com/x')
  await button(page, 'Save and approve').click()
  await expect(page.getByTestId('note')).toContainText('approved')
  expect(tool.movie('home-alone-1990')).toMatchObject({ status: 'approved', sources: [{}, { label: 'Example', url: 'https://example.com/x' }] })
})

test('removing a movie the catalog needs warns first, and then says it can’t be released', async ({ page, tool }) => {
  await expect(page.getByTestId('state')).toContainText('Ready to be released')
  await button(page, /^In the game/).click()
  const hard = (parse(tool.text()) as MovieRecord[]).filter((r) => r.status === 'approved' && r.difficulty === 'hard')
  const spare = hard.length - 3
  for (const r of hard.slice(0, spare)) {
    await inList(page, r.titles.original).click()
    await button(page, 'Remove from the game').click()
    await expect(page.getByTestId('note')).toContainText('removed')
  }
  const last = hard[spare]
  await inList(page, last.titles.original).click()
  let message = ''
  page.once('dialog', (d) => ((message = d.message()), void d.dismiss()))
  await button(page, 'Remove from the game').click()
  expect(message).toContain('hard: 2 movies, and the game needs at least 3.')
  expect(tool.movie(last.id).status).toBe('approved')
  page.once('dialog', (d) => d.accept())
  await button(page, 'Remove from the game').click()
  await expect(page.getByTestId('state')).toContainText('Can’t be released yet')
  expect(tool.movie(last.id).status).toBe('dropped')
  await button(page, /^Rejected/).click()
  await inList(page, last.titles.original).click()
  await button(page, 'Back to draft').click()
  await expect(page.getByTestId('note')).toContainText('back to draft')
})

test('a file changed or broken outside the tool is never overwritten', async ({ page, tool }) => {
  await inList(page, 'Home Alone').click()
  const outside = `${tool.text()}# added by hand\n`
  writeFileSync(tool.file, outside)
  await button(page, 'Approve').click()
  await expect(page.getByTestId('note')).toContainText('changed outside this page')
  expect(tool.text()).toBe(outside)
  await button(page, /^Load the file again/).click()
  await expect(button(page, /^Load the file again/)).toBeHidden() // it has arrived
  await button(page, 'Approve').click()
  await expect(page.getByTestId('note')).toHaveText('Home Alone: approved.')
  expect(tool.text().endsWith('# added by hand\n')).toBe(true)

  writeFileSync(tool.file, tool.text().replace('year: 1988', 'year: soon'))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('die-hard-1988: year')
  await noViolations(page)
})

test('only its own page can use the server', async ({ request, tool }) => {
  const api = tool.url + 'api/'
  const state = await (await request.get(`${api}catalog`)).json()
  const save = (headers: Record<string, string>, record: object = state.records[0]) =>
    request.post(`${api}save`, { headers: { 'Content-Type': 'application/json', ...headers }, data: JSON.stringify({ version: state.version, record }) })
  const own = { Origin: new URL(tool.url).origin }
  const before = tool.text()
  expect((await request.get(`${api}catalog`, { headers: { Host: 'evil.example' } })).status()).toBe(403)
  expect((await save({})).status()).toBe(403)
  expect((await save({ Origin: 'https://evil.example' })).status()).toBe(403)
  expect((await save({ ...own, 'Content-Type': 'text/plain' })).status()).toBe(403)
  expect((await save(own, { ...state.records[0], id: 'new-movie-2000' })).status()).toBe(400)
  expect((await save(own, { ...state.records[0], status: 'approved', sources: [] })).status()).toBe(400)
  expect(tool.text()).toBe(before)
  expect((await save(own, { ...state.records[0], year: 1991 })).status()).toBe(200)
})
