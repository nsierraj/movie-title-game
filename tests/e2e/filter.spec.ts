// Filters in the browser (specs/005-filters). In the 15-movie fixture, 12 movies are from before 2000,
// 10 are R or not rated, and one is G.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, approved, chooseLanguage, label, openStart } from './helpers.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const box = (page: Page, name: RegExp) => page.getByRole('checkbox', { name })
const summary = (page: Page) => page.getByTestId('filter-summary')
const status = (page: Page) => page.getByTestId('filter-status')
const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])

async function openFilters(page: Page, lang: 'en' | 'es' = 'en') {
  await openStart(page)
  await chooseLanguage(page, lang)
  await button(page, lang === 'en' ? 'Filter movies' : 'Filtrar películas').click()
}

test('a filtered Classic round: matching movies only, the note, and the same filters again', async ({ page }) => {
  await openFilters(page)
  await expect(summary(page)).toHaveText('Playing with all movies')
  await expect(status(page)).toHaveText('Matching movies: 15')
  await box(page, /^1970s and earlier \(4\)$/).check()
  await box(page, /^1980s \(2\)$/).check()
  await expect(status(page)).toContainText('Matching movies: 6')
  await box(page, /^1990s \(6\)$/).check()
  await expect(status(page)).toHaveText('Matching movies: 12')
  await expect(summary(page)).toHaveText('Only: 1970s and earlier, 1980s, 1990s')
  await noViolations(page, 'filters open')

  await button(page, 'Play').click()
  const titles = new Set(approved.filter((m) => m.year < 2000).map((m) => m.titles.original))
  for (let i = 0; i < 10; i++) {
    expect(titles).toContain(await page.getByTestId('prompt-title').textContent())
    await answerAndContinue(page, 0)
  }
  await expect(page.getByTestId('results-filtered')).toBeVisible()
  await expect(page.getByTestId('results-best')).toHaveCount(0)
  await noViolations(page, 'filtered results')
  await button(page, 'Play again').click()
  expect(titles).toContain(await page.getByTestId('prompt-title').textContent())
})

test('too few movies: Play explains instead of starting', async ({ page }) => {
  await openFilters(page)
  await box(page, /^G \(1\)$/).check()
  await expect(status(page)).toContainText('You need at least 10. Add another rating.')
  await button(page, 'Filter movies').click() // closed, the reason stays
  await button(page, 'Play').click()
  await expect(status(page)).toBeFocused()
  await expect(box(page, /^G /)).toBeVisible()
  await expect(page.getByTestId('question')).toHaveCount(0)
  await noViolations(page, 'too few')
  await box(page, /^R /).check()
  await expect(status(page)).toHaveText('Matching movies: 8You need at least 10. Add another rating.')
  await box(page, /^Not rated /).check()
  await button(page, 'Play').click()
  await expect(page.getByTestId('question')).toBeVisible()
})

test('filters are remembered and cleared, by keyboard', async ({ page }) => {
  await openFilters(page)
  await box(page, /^R /).press('Space')
  await box(page, /^Not rated /).press('Space')
  await page.reload()
  await expect(summary(page)).toHaveText(/^(Only|Solo): R, (Not rated|Sin clasificación)$/)
  await page.getByRole('button', { name: /^(Clear filters|Quitar filtros)$/ }).press('Enter')
  await expect(page.getByRole('button', { name: /^(Filter movies|Filtrar películas)$/ })).toBeFocused()
  await page.reload()
  await expect(summary(page)).toHaveText(/^(Playing with all movies|Con todas las películas)$/)
})

test('a filtered Survival run offers no place and no nickname; the daily ignores filters', async ({ page }) => {
  await openFilters(page, 'es')
  await box(page, /^R /).check()
  await box(page, /^Sin clasificación /).check()
  await page.getByRole('radio', { name: 'Supervivencia' }).check()
  await page.getByRole('button', { name: label.play }).click()
  await expect(page.getByTestId('question')).toBeVisible()
  while ((await page.getByTestId('results').count()) === 0) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results-filtered')).toHaveText('Jugaste con filtros, así que estos puntos no cuentan para la tabla ni para tu récord.')
  await expect(page.getByTestId('board-note')).toHaveCount(0)
  await button(page, 'Cambiar modo o idioma').click()
  await button(page, 'Jugar el reto de hoy').click()
  for (let i = 0; i < 5; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results-filtered')).toHaveCount(0)
  await expect(page.getByTestId('board-note')).toBeVisible()
})

test('fits a 320-pixel phone in Spanish', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openFilters(page, 'es')
  for (const c of await page.getByRole('checkbox').all()) await c.check()
  await expect(summary(page)).toHaveText('Con todas las películas') // everything chosen leaves nothing out
  await box(page, /^G /).uncheck()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await noViolations(page, 'Spanish filters')
})
