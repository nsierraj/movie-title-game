// Palomitas and the feedback (specs/012-redesign/step-3-palomitas.md).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, chooseLanguage, correctIndex, expectedRound, menu, openStart, playButton, startRound } from './helpers.ts'

const mood = (page: Page) => page.getByTestId('palomitas').getAttribute('data-mood')
const wrong = (i: number) => (i + 1) % 4

/** The result and the next button are both between the top and the menu. */
async function inView(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const at = (id: string) => document.querySelector(`[data-testid=${id}]`)!.getBoundingClientRect()
    const menu = at('menu').top
    return at('result-line').top >= 0 && at('next').bottom <= (menu > 0 ? menu : innerHeight)
  })
}

for (const [size, width, height] of [['small phone', 320, 640], ['phone', 390, 760], ['computer', 1200, 700]] as const) {
  test(`asks, reacts, and the result comes into view on a ${size}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await startRound(page, 'es', 71)
    const round = expectedRound(71, 'es')
    for (const [i, q] of round.slice(0, 4).entries()) {
      expect(await mood(page)).toBe('ask')
      const right = i % 2 === 0
      await page.getByTestId('choice').nth(right ? correctIndex(q) : wrong(correctIndex(q))).click()
      await expect(page.getByTestId('result-line')).toBeFocused()
      expect(await mood(page)).toBe(right ? 'right' : 'wrong')
      await expect.poll(() => inView(page)).toBe(true)
      await page.getByTestId('next').click()
      await expect(page.getByTestId('reveal')).toHaveCount(0)
    }
  })
}

test('nothing waits for the reaction, and a player who scrolls is left alone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await startRound(page, 'es', 72)
  await page.getByTestId('choice').first().click()
  await page.getByTestId('next').evaluate((b: HTMLElement) => b.click()) // before the page moves
  await expect(page.getByTestId('progress')).toHaveText('Película 2 de 10')
  await page.waitForTimeout(900)
  expect(await page.evaluate(() => scrollY)).toBe(0) // the last question's scroll was called off

  await page.evaluate(() => void setInterval(() => dispatchEvent(new Event('touchmove')), 50)) // a finger that keeps moving
  await page.getByTestId('choice').first().click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  await page.waitForTimeout(900)
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

for (const [width, height] of [[320, 640], [1200, 500]] as const) {
  test(`the next question opens at its top, during the scroll or after it, at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await startRound(page, 'es', 72)
    for (const [i, wait] of [650, 1600].entries()) {
      await page.getByTestId('choice').first().click()
      await expect(page.getByTestId('reveal')).toBeVisible()
      await page.waitForTimeout(wait)
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
      await page.getByTestId('next').evaluate((b: HTMLElement) => b.click())
      await expect(page.getByTestId('progress')).toHaveText(`Película ${i + 2} de 10`)
      await page.waitForTimeout(700)
      expect(await page.evaluate(() => scrollY)).toBe(0)
      await expect(page.getByTestId('prompt-title')).toBeFocused()
    }
  })
}

test('the longest titles leave the four choices above the menu', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await startRound(page, 'es', 73)
  // The real catalog's longest title and longest word, in the wide font many phones use.
  await page.evaluate(() => document.documentElement.style.setProperty('--marquee', 'Verdana'))
  for (const title of ['Eterno resplandor de una mente sin recuerdos', 'El espantatiburones']) {
    await page.getByTestId('prompt-title').evaluate((h, text) => {
      h.textContent = text
      h.classList.toggle('is-long', text.length > 28)
    }, title)
    const last = (await page.getByTestId('choice').last().boundingBox())!
    expect(last.y + last.height, title).toBeLessThanOrEqual((await page.getByTestId('menu').boundingBox())!.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), title).toBeLessThanOrEqual(360)
    await page.screenshot({ path: info.outputPath(`${title.slice(0, 6)}.png`) })
  }
})

test('a special moment gets popcorn once: not on Back, and not for an ordinary round', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 760 })
  await startRound(page, 'es', 74)
  for (const q of expectedRound(74, 'es')) await answerAndContinue(page, correctIndex(q))
  await expect(page.getByTestId('popcorn')).toBeAttached() // the first badge, and a perfect round
  expect(await mood(page)).toBe('party')
  await expect(page.getByTestId('results-perfect')).toHaveText('¡Ronda perfecta!')
  await expect(page.getByTestId('results-best')).toHaveText(/^Tu récord: \d+$/)
  await page.waitForTimeout(500)
  await page.screenshot({ path: info.outputPath('popcorn.png') })
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  const name = await page.getByTestId('score').getAttribute('aria-label')
  await expect(page.getByTestId('score')).toHaveText(name!) // counted up to it
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  await menu(page, 'Tabla').click()
  await expect(page.getByTestId('board-empty')).toBeVisible()
  expect(await mood(page)).toBe('sleep')
  await page.goBack()
  await expect(page.getByTestId('score')).toHaveText(name!)
  expect(await mood(page)).toBe('party')
  await expect(page.getByTestId('popcorn')).toHaveCount(0)

  await page.getByRole('button', { name: 'Jugar otra vez' }).click()
  await expect(page.getByTestId('question')).toBeVisible()
  await menu(page, 'Más').click()
  await expect(page.getByText('Soy Palomitas y yo hago las preguntas.')).toBeVisible()
  expect(await mood(page)).toBe('hello')
})

test('with reduced motion nothing moves, and the numbers are final at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await startRound(page, 'en', 75)
  for (const [i, q] of expectedRound(75, 'en').entries()) {
    await page.getByTestId('choice').nth(correctIndex(q)).click()
    await expect(page.getByTestId('reveal')).toBeVisible()
    if (i === 0) {
      expect(await page.getByTestId('hud-score').textContent()).toMatch(/^Score: [1-9]\d+$/)
      expect(await page.getByTestId('palomitas').evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
      await expect.poll(() => inView(page)).toBe(true)
    }
    await page.getByTestId('next').click()
    await expect(page.getByTestId('reveal')).toHaveCount(0)
  }
  await expect(page.getByTestId('results')).toBeVisible()
  expect(await page.getByTestId('score').textContent()).toBe(await page.getByTestId('score').getAttribute('aria-label'))
  expect(await page.getByTestId('popcorn').locator('svg').first().evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
})

for (const font of ['its own font', 'a wide font']) test(`the marquee has its character, and nothing moves when the card fills in, with ${font}`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  let release = () => {}
  const held = new Promise<void>((r) => (release = r))
  await page.route('**/v1/session', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('?seed=76')
  await expect(page.getByTestId('daily').getByTestId('palomitas')).toBeVisible()
  if (font === 'a wide font') await page.addStyleTag({ content: ':root { --sans: Verdana; --marquee: Verdana }' })
  const before = (await playButton(page).boundingBox())!.y
  release()
  await expect(page.getByRole('button', { name: /reto de hoy/ })).toBeVisible()
  expect(Math.abs((await playButton(page).boundingBox())!.y - before)).toBeLessThanOrEqual(2)
  await chooseLanguage(page, 'en')
  await openStart(page)
})
