// The new look's behavior (specs/012-redesign/step-2-look.md): badge details and the round's bar.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, chooseLanguage, config, correctIndex, expectedRound, menu, openStart, playButton, startRound } from './helpers.ts'

const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
const detail = (page: Page) => page.getByTestId('badge-detail')

test('a badge opens its details, by tap and by keyboard, and gives the focus back', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openStart(page)
  await menu(page, 'Progreso').click()
  await expect(page.getByTestId('badges').getByRole('button')).toHaveCount(config.badges.length)
  const badge = page.getByRole('button', { name: 'Permanencia voluntaria Todavía no · 0 de 7' })
  await badge.click()
  await expect(detail(page).getByRole('heading')).toHaveText('Permanencia voluntaria')
  await expect(detail(page)).toContainText('Termina el reto del día 7 días seguidos')
  await expect(detail(page)).toContainText('0 de 7')
  await noViolations(page, 'badge detail')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.screenshot({ path: info.outputPath('detail.png') })
  await page.mouse.click(160, 20) // outside the panel
  await expect(detail(page)).toBeHidden()

  await badge.focus()
  await page.keyboard.press('Enter')
  await expect(detail(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detail(page)).toBeHidden()
  await expect(badge).toBeFocused()
  await badge.press('Enter')
  await detail(page).getByRole('button', { name: 'Cerrar' }).click()
  await expect(detail(page)).toBeHidden()
})

test('every menu icon is drawn in its place, at one size', async ({ page }) => {
  await openStart(page)
  const icons = await page.getByTestId('menu').locator('svg').evaluateAll((all) =>
    all.map((svg) => [svg.getBoundingClientRect().width, getComputedStyle(svg).padding, getComputedStyle(svg).borderTopWidth].join()),
  )
  expect(icons).toEqual(Array(4).fill('26,0px,0px'))
})

test("the round's bar grows with each answer, and Survival has none", async ({ page }) => {
  const share = () =>
    page.getByTestId('round-bar').evaluate((bar) => Math.round((100 * bar.firstElementChild!.getBoundingClientRect().width) / bar.getBoundingClientRect().width))
  await startRound(page, 'en', 61)
  expect(await share()).toBe(0)
  await page.getByTestId('choice').first().click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  expect(await share()).toBe(10)
  await page.getByTestId('next').click()
  await expect(page.getByTestId('progress')).toHaveText('Movie 2 of 10')
  expect(await share()).toBe(10)
  await menu(page, 'Play').click()
  await playButton(page, 'survival').click()
  await page.getByRole('button', { name: 'Start another one' }).click()
  await expect(page.getByTestId('hud-hearts')).toBeVisible()
  await expect(page.getByTestId('round-bar')).toHaveCount(0)
})

for (const [size, width, height, colorScheme] of [['phone', 360, 740, 'light'], ['phone', 360, 740, 'dark'], ['computer', 1200, 800, 'light'], ['computer', 1200, 800, 'dark']] as const) {
  test(`every screen in its new look on a ${size}, ${colorScheme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height })
    const shot = async (name: string) => {
      await noViolations(page, name)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(width)
      await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true })
      if (size !== 'phone') return
      // Many phones have none of the narrow title fonts, and use a wider one.
      await page.setViewportSize({ width: 320, height })
      await page.evaluate(() => document.documentElement.style.setProperty('--marquee', 'Verdana'))
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name}, wide font`).toBeLessThanOrEqual(320)
      if (name === '4-results') {
        // The number and the word, each whole on its line.
        const score = page.getByTestId('score')
        const lines = await score.evaluate((h) => h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight))
        expect(Math.round(lines)).toBeLessThanOrEqual(2)
      }
      await page.screenshot({ path: info.outputPath(`${name}-wide-font.png`), fullPage: true })
      await page.evaluate(() => document.documentElement.style.removeProperty('--marquee'))
      await page.setViewportSize({ width, height })
    }
    await openStart(page, 21)
    await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./)
    await chooseLanguage(page, 'es')
    await shot('1-start')
    await playButton(page).click()
    await expect(page.getByTestId('question')).toBeVisible()
    await shot('2-question')
    const round = expectedRound(21, 'es')
    for (const [i, q] of round.entries()) {
      if (i === 1) {
        await page.getByTestId('choice').nth((correctIndex(q) + 1) % 4).click()
        await expect(page.getByTestId('reveal')).toBeVisible()
        await shot('3-reveal')
        await page.getByTestId('next').click()
        await expect(page.getByTestId('reveal')).toHaveCount(0)
      } else await answerAndContinue(page, correctIndex(q))
    }
    await expect(page.getByTestId('results')).toBeVisible()
    await shot('4-results')
    await menu(page, 'Progreso').click()
    await expect(page.getByTestId('badges')).toBeVisible()
    await shot('5-progress')
    await menu(page, 'Tabla').click()
    await expect(page.getByTestId('board-closes')).toBeVisible()
    await shot('6-board')
    await menu(page, 'Más').click()
    await shot('7-more')
    await menu(page, 'Jugar').click()
    await playButton(page, 'survival').click()
    await expect(page.getByTestId('question')).toBeVisible()
    await page.getByTestId('choice').first().click()
    await expect(page.getByTestId('reveal')).toBeVisible()
    await shot('8-survival')
    await menu(page, 'Jugar').click()
    await playButton(page).click()
    await shot('9-saved')
  })
}
