// A reload resumes the round where it was (spec FR-022).
import { expect, test } from '@playwright/test'
import { next, startRound } from './helpers.ts'

test('a reload mid-question shows the same question and choices', async ({ page }) => {
  await startRound(page, 'en', 31)
  await page.getByTestId('choice').first().click()
  await next(page)
  const title = await page.getByTestId('prompt-title').textContent()
  const choices = await page.getByTestId('choice-text').allTextContents()
  await page.reload()
  await expect(page.getByTestId('question')).toBeVisible()
  await expect(page.getByTestId('prompt-title')).toHaveText(title!)
  expect(await page.getByTestId('choice-text').allTextContents()).toEqual(choices)
  await expect(page.getByTestId('progress')).toContainText('2')
  await expect(page.getByTestId('reveal')).toHaveCount(0)
})

test('a reload after answering shows the reveal, and the answer cannot change', async ({ page }) => {
  await startRound(page, 'es', 32)
  await page.getByTestId('choice').nth(2).click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  const result = await page.getByTestId('result-line').textContent()
  await page.reload()
  await expect(page.getByTestId('reveal')).toBeVisible()
  await expect(page.getByTestId('result-line')).toHaveText(result!)
  await expect(page.getByTestId('choice').nth(2)).toHaveAttribute('data-picked', 'true')
  // Every choice stays locked; clicking another changes nothing.
  for (let i = 0; i < 4; i++) await expect(page.getByTestId('choice').nth(i)).toHaveAttribute('aria-disabled', 'true')
  await page.getByTestId('choice').nth(0).click({ force: true })
  await expect(page.getByTestId('choice').nth(2)).toHaveAttribute('data-picked', 'true')
  await expect(page.getByTestId('choice').filter({ hasText: /Your pick|Tu respuesta/ })).toHaveCount(1)
})

test('pressing Play before the startup call returns still starts a round, and it stays', async ({ page }) => {
  // Hold the session reply for a second, so Play is pressed while it's in flight.
  await page.route('http://localhost:8787/v1/session', async (route) => {
    await new Promise((r) => setTimeout(r, 1000))
    await route.continue()
  })
  await page.goto('./?seed=33')
  await page.getByLabel('English', { exact: true }).check()
  await page.getByTestId('start').getByRole('button', { name: /^(Play|Jugar|Loading…|Cargando…)$/ }).click()
  await expect(page.getByTestId('question')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('question')).toBeVisible()
  await expect(page.getByTestId('start')).toHaveCount(0)
})
