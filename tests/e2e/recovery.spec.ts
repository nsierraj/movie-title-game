// Recovery codes (specs/007-recovery-code). Each browser context is its own device.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { answerAndContinue, chooseLanguage, openStart, startRound } from './helpers.ts'

const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const panel = (page: Page) => page.getByTestId('recovery')
const narrow = (page: Page) => page.setViewportSize({ width: 320, height: 640 })
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)

async function finishClassic(page: Page, seed: number) {
  await startRound(page, 'en', seed)
  for (let i = 0; i < 10; i++) await answerAndContinue(page, 0)
  await button(page, 'See your progress').click()
}
async function getCode(page: Page): Promise<string> {
  await button(page, 'Show my code').click()
  return (await page.getByTestId('recovery-code').textContent())!
}
async function otherDevice(browser: Browser, info: { project: { use: any } }) {
  const { baseURL, viewport, userAgent, isMobile, hasTouch } = info.project.use
  const page = await (await browser.newContext({ baseURL, viewport, userAgent, isMobile, hasTouch })).newPage()
  await narrow(page)
  return page
}

test('a code brings progress and an open round to a new device, from the start screen', async ({ page, browser }, info) => {
  await narrow(page)
  await openStart(page)
  await chooseLanguage(page, 'en')
  await button(page, 'Your progress').click()
  await expect(panel(page)).toContainText('Finish a round')
  await expect(button(page, 'Show my code')).toHaveCount(0)

  await finishClassic(page, 41)
  await button(page, 'Show my code').click()
  await expect(page.getByTestId('recovery-code')).toHaveText(/^([346789CDFHJKMNPQRTVWXY]{4}-){2}[346789CDFHJKMNPQRTVWXY]{4}$/)
  await expect(page.getByText(/^Your code:/)).toBeFocused()
  await noViolations(page, 'code')
  await fits(page)
  const code = (await page.getByTestId('recovery-code').textContent())!
  const best = await page.getByTestId('best-classic').textContent()
  await button(page, 'Back').click()
  await button(page, 'Play again').click()
  const prompt = await page.getByTestId('prompt-title').textContent()

  const other = await otherDevice(browser, info)
  await openStart(other)
  await chooseLanguage(other, 'en')
  await button(other, 'I have a recovery code').click()
  const input = other.getByLabel('Your recovery code')
  await expect(input).toBeFocused()
  await input.fill('CCCC-CCCC-CCCC')
  await other.keyboard.press('Enter')
  await expect(other.getByRole('alert')).toHaveText("That code doesn't work. Check it and try again.")
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('CCCC-CCCC-CCCC')
  await noViolations(other, 'wrong code')
  await fits(other)

  await input.fill(code.toLowerCase().replaceAll('-', ' '))
  await other.keyboard.press('Enter')
  await expect(other.getByTestId('recovered')).toHaveText('Done! Your progress is here.')
  await expect(other.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(other.getByTestId('best-classic')).toHaveText(best!)
  await noViolations(other, 'recovered')
  await button(other, 'Back').click()
  await expect(other.getByTestId('prompt-title')).toHaveText(prompt!)

  // The first device still works, and the second goes on from its answer.
  await answerAndContinue(page, 0)
  await other.reload()
  await expect(other.getByTestId('progress')).toHaveText('Movie 2 of 10')
  await other.context().close()
})

test('a device with progress is asked first, can cancel, and can recover twice in a row', async ({ page, browser }, info) => {
  await finishClassic(page, 42)
  const code = await getCode(page)
  const other = await otherDevice(browser, info)
  await finishClassic(other, 43)
  const own = await getCode(other)
  await button(other, 'Back').click()
  await button(other, 'See your progress').click()

  await button(other, 'I have a recovery code').click()
  await other.getByLabel('Your recovery code').fill(code)
  await button(other, 'Get my progress').click()
  const loses = other.getByTestId('recovery-loses')
  await expect(loses).toBeFocused()
  await expect(loses).toContainText('with its own code')
  await noViolations(other, 'question')
  await fits(other)
  await button(other, 'Cancel').click()
  await expect(other.getByRole('heading', { name: 'Keep your progress' })).toBeFocused()
  await button(other, 'Show my code').click()
  await expect(other.getByTestId('recovery-code')).toHaveText(own)

  await button(other, 'Back').click()
  await button(other, 'See your progress').click()
  for (const [enter, shown] of [[code, code], [own, own]]) {
    await button(other, 'I have a recovery code').click()
    await other.getByLabel('Your recovery code').fill(enter)
    await button(other, 'Get my progress').click()
    await button(other, 'Yes, use the code').click()
    await expect(other.getByTestId('recovered')).toBeVisible()
    await button(other, 'Show my code').click()
    await expect(other.getByTestId('recovery-code')).toHaveText(shown)
    await button(other, 'Close').click()
    await expect(other.getByRole('heading', { name: 'Keep your progress' })).toBeFocused()
  }
  await other.context().close()
})

test('copy a code, and replace it after a question', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { if (w.blocked) throw new Error('no'); w.copied = text } } })
  })
  await finishClassic(page, 44)
  const code = await getCode(page)
  await button(page, 'Copy code').click()
  await expect(panel(page).getByRole('status')).toHaveText("Copied. Save it somewhere you won't lose it.")
  expect(await page.evaluate(() => (window as any).copied)).toBe(code)
  await page.evaluate(() => ((window as any).blocked = true))
  await button(page, 'Copy code').click()
  await expect(panel(page).getByRole('status')).toContainText('Write it down')

  await button(page, 'Get a new code').click()
  await expect(page.getByText('Your current code stops working.')).toBeFocused()
  await noViolations(page, 'replace')
  await button(page, 'Yes, get a new one').click()
  await expect(page.getByTestId('recovery-code')).not.toHaveText(code)
  await expect(page.getByText(/^Your code:/)).toBeFocused()

  // The start screen offers the form only to a device without progress.
  await button(page, 'Back').click()
  await page.getByRole('button', { name: /^Change mode/ }).click()
  await expect(page.getByTestId('start-level')).toBeVisible()
  await expect(button(page, 'I have a recovery code')).toHaveCount(0)
})
