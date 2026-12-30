// Badges and the progress screen (spec US3).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, config, correctIndex, expectedRound, openStart, startRound } from './helpers.ts'

const API = 'http://localhost:8787'
const noViolations = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const badge = (page: Page, id: string) => page.getByTestId(`badge-${id}`)

test('the first round earns Opening Night, and the progress screen lists every badge', async ({ page }) => {
  const round = expectedRound(21, 'en')
  await startRound(page, 'en', 21)
  for (const q of round) await answerAndContinue(page, correctIndex(q))
  const fresh = page.getByTestId('results-new-badge')
  await expect(fresh.first()).toContainText('New badge: Opening Night')
  await expect(fresh.first()).toContainText('Finish your first round')
  await noViolations(page)

  await page.getByRole('button', { name: 'See your progress' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Your progress' })).toBeFocused()
  await expect(page.getByTestId('best-classic')).toHaveText('Best in Classic: 2825')
  await expect(page.getByTestId('best-survival')).toHaveText('Best in Survival: Not played yet')
  await expect(page.getByTestId('badges').getByRole('listitem')).toHaveCount(config.badges.length)
  await expect(badge(page, 'opening-night')).toContainText('✓ Earned')
  await expect(badge(page, 'film-critic')).toContainText('Not yet')
  await expect(badge(page, 'film-critic')).not.toContainText('✓')
  const rejected = round.filter((q) => q.choices.some((c) => c.types.includes('spain'))).length
  await expect(badge(page, 'not-from-madrid')).toContainText(`${rejected} of 25`)
  await noViolations(page)

  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByTestId('results')).toBeVisible()
  await expect(fresh.first()).toContainText('Opening Night')
})

test('from the start screen, in Spanish, and back', async ({ page }) => {
  await openStart(page)
  await page.getByLabel('Español', { exact: true }).check()
  await page.getByRole('button', { name: 'Tu progreso' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tu progreso' })).toBeFocused()
  await expect(badge(page, 'opening-night')).toContainText('Función de estreno')
  await expect(badge(page, 'opening-night')).toContainText('Todavía no')
  await noViolations(page)
  await page.getByRole('button', { name: 'Regresar' }).click()
  await expect(page.getByTestId('start')).toBeVisible()
})

test('a badge earned outside a round is noted at the next visit and can be dismissed', async ({ page }) => {
  await page.route(`${API}/v1/session`, async (route) => {
    const res = await route.fetch()
    const json = await res.json()
    json.me.unannounced = ['film-critic']
    await route.fulfill({ response: res, json })
  })
  const announced = page.waitForRequest(`${API}/v1/me/announced`)
  await openStart(page)
  // The note moves the language options down, so a click before it arrives could miss.
  await expect(page.getByRole('status').filter({ hasText: 'Crítico de cine' })).toBeVisible()
  await page.getByLabel('English', { exact: true }).check()
  await expect(page.getByRole('status').filter({ hasText: 'New since your last visit: Film Critic' })).toBeVisible()
  expect(JSON.parse((await announced).postData()!).badges).toEqual(['film-critic'])
  await noViolations(page)
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('New since your last visit')).toHaveCount(0)
})
