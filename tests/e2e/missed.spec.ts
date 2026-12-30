// Titles I missed (specs/006-missed-titles).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, correctIndex, expectedRound, menu, openStart, startRound } from './helpers.ts'

const noViolations = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const missed = (page: Page) => page.getByTestId('missed')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test("a round's misses on the results, then all of them on the progress screen, by keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const round = expectedRound(21, 'en')
  await startRound(page, 'en', 21)
  const wrong = [1, 4, 8]
  for (const [i, q] of round.entries()) await answerAndContinue(page, wrong.includes(i) ? (correctIndex(q) + 1) % 4 : correctIndex(q))
  const movies = wrong.map((i) => round[i].movie)

  const summary = missed(page).locator('summary')
  await expect(summary).toHaveText('Titles you missed this round: 3')
  await expect(missed(page).getByTestId('title-mexico').first()).toBeHidden()
  await noViolations(page)
  await summary.focus()
  await page.keyboard.press('Enter')
  await expect(missed(page).getByTestId('title-mexico').first()).toBeVisible()
  await expect(missed(page).getByTestId('title-mexico')).toHaveText(movies.map((m) => m.titles.mexico))
  await expect(missed(page).getByTestId('title-original')).toHaveText(movies.map((m) => m.titles.original))
  await expect(missed(page).getByTestId('title-spain')).toHaveText(movies.map((m) => m.titles.spain ?? 'Spain kept the original title'))
  await expect(missed(page).getByTestId('title-mexico').first()).toHaveAttribute('lang', 'es-MX')
  await noViolations(page)

  await button(page, 'See your progress').click()
  await expect(summary).toHaveText('Titles you missed: 3')
  await summary.click()
  await expect(missed(page)).toContainText('it leaves this list')
  await expect(missed(page).getByTestId('title-original')).toHaveText(movies.map((m) => m.titles.original).reverse())
  await noViolations(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('a perfect round shows no list on the results, and an empty one on the progress screen', async ({ page }) => {
  await startRound(page, 'es', 5)
  for (const q of expectedRound(5, 'es')) await answerAndContinue(page, correctIndex(q))
  await expect(page.getByTestId('results')).toBeVisible()
  await expect(missed(page)).toHaveCount(0)
  await button(page, 'Ver tu progreso').click()
  await missed(page).locator('summary').click()
  await expect(missed(page)).toContainText('Películas que se te fueron: 0')
  await expect(missed(page)).toContainText('Aquí no hay nada')
})

test('a list that fails to load says so and can be tried again', async ({ page }) => {
  await page.route('**/v1/missed', (route) => route.fulfill({ status: 400, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'x' } }))
  await openStart(page)
  await menu(page, 'Progreso').click()
  await expect(page.getByTestId('missed-status')).toHaveText('No se pudo cargar la lista.')
  await noViolations(page)
  await page.unroute('**/v1/missed')
  await button(page, 'Intentar de nuevo').click()
  await expect(missed(page)).toBeVisible()
  await expect(page.getByTestId('missed-status')).toBeEmpty()
})
