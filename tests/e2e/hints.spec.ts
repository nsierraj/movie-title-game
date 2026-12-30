// Hints in the browser (specs/011-hints).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, chooseLanguage, config, correctIndex, expectedRound, next, openStart, startRound } from './helpers.ts'

const use = (page: Page) => page.getByRole('button', { name: /^(Use a hint|Usar una pista)/ })
const out = (page: Page) => page.locator('.choice.is-removed')
const noViolations = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])

test('two titles go, they stay out after a reload, and a right answer gives half', async ({ page }, info) => {
  await startRound(page, 'en', 7)
  const round = expectedRound(7, 'en')
  await expect(use(page)).toHaveText('Use a hint (2 left)')
  await noViolations(page)
  await page.screenshot({ path: info.outputPath('before.png'), fullPage: true })
  await use(page).press('Enter')
  await expect(page.getByTestId('hint-used')).toBeFocused()
  await expect(out(page)).toHaveCount(2)
  await noViolations(page)
  await page.screenshot({ path: info.outputPath('after.png'), fullPage: true })

  await out(page).first().click({ force: true })
  await expect(page.getByTestId('reveal')).toHaveCount(0) // a removed title can't be picked
  const texts = await out(page).allTextContents()
  await page.reload()
  await expect(out(page)).toHaveCount(2)
  expect(await out(page).allTextContents()).toEqual(texts)

  await page.getByTestId('choice').nth(correctIndex(round[0])).click()
  await expect(page.getByTestId('reveal-points')).toContainText(`+${config.scoring.points.easy / 2} points`)
  await expect(page.getByTestId('reveal-hinted')).toHaveText('Half the points, because you used a hint')
  await expect(page.getByTestId('hint')).toHaveCount(0)
  await noViolations(page)
  await page.screenshot({ path: info.outputPath('reveal.png'), fullPage: true })
  await next(page)

  await expect(use(page)).toHaveText('Use a hint (1 left)')
  await use(page).click()
  await expect(out(page)).toHaveCount(2)
  await page.locator('.choice:not(.is-removed)').first().click()
  await next(page)
  await expect(page.getByTestId('hint')).toHaveText('No hints left in this round')
  await expect(out(page)).toHaveCount(0)
})

test('Survival has them, in Spanish, on a small phone', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openStart(page, 5)
  await page.getByLabel('Supervivencia').check()
  await page.getByRole('button', { name: 'Jugar', exact: true }).click()
  await use(page).click()
  await expect(page.getByTestId('hint-used')).toHaveText('La pista quitó 2 títulos. Si le atinas, ganas la mitad de los puntos.')
  await noViolations(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.screenshot({ path: info.outputPath('small.png'), fullPage: true })
})

test('answers wait for a hint that is on its way', async ({ page }) => {
  await startRound(page, 'en', 9)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/v1/rounds/hint', async (route) => {
    await held
    await route.continue()
  })
  await use(page).click()
  await page.getByTestId('choice').first().click({ force: true })
  await expect(page.getByTestId('choice').first()).toHaveAttribute('data-picked', 'false')
  release()
  await expect(out(page)).toHaveCount(2)
  await expect(page.getByTestId('reveal')).toHaveCount(0)
})

test('the daily challenge has none', async ({ page }) => {
  await openStart(page)
  await chooseLanguage(page, 'en')
  await page.getByRole('button', { name: "Play today's challenge" }).click()
  await expect(page.getByTestId('question')).toBeVisible()
  await expect(page.getByTestId('hint')).toHaveCount(0)
  await answerAndContinue(page)
})
