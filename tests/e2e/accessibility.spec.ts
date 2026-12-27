import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, config, expectedRound, openStart, startRound } from './helpers.ts'

const total = config.classic.questionsPerRound

async function expectNoAxeViolations(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
}

test('a full round can be played with the keyboard alone (FR-017)', async ({ page, browserName, isMobile }) => {
  test.skip(isMobile || browserName !== 'chromium', 'keyboard play is checked on desktop')
  await openStart(page, 4)
  // Focus starts on the preselected language option; Space selects, Tab reaches Play.
  await expect(page.getByLabel('English', { exact: true })).toBeFocused()
  await page.keyboard.press('Space')
  for (let i = 0; i < 4; i++) {
    const name = await page.evaluate(() => document.activeElement?.textContent ?? '')
    if (/^(Play|Jugar)$/.test(name.trim())) break
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  for (let i = 0; i < total; i++) {
    await expect(page.getByTestId('question')).toBeVisible()
    await expect(page.getByTestId('prompt-title')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('choice').first()).toBeFocused()
    await page.keyboard.press(i % 2 === 0 ? 'Enter' : 'Space')
    await expect(page.getByTestId('result-line')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('next')).toBeFocused()
    await page.keyboard.press('Enter')
  }
  await expect(page.getByTestId('results')).toBeVisible()
  await expect(page.getByTestId('score')).toBeFocused()
})

for (const start of ['en', 'es'] as const) {
  test(`titles and page carry their language tags, starting in ${start} (FR-018)`, async ({ page }) => {
    const q = expectedRound(21, start)[0]
    if (start === 'en') expect(q.choices.some((c) => c.lang === 'es-ES'), 'seed must deal a Spain-title choice').toBe(true)
    await startRound(page, start, 21)
    await expect(page.locator('html')).toHaveAttribute('lang', start === 'en' ? 'en-US' : 'es-MX')
    await expect(page.getByTestId('prompt-title')).toHaveAttribute('lang', start === 'en' ? 'en-US' : 'es-MX')
    const langs = await page.getByTestId('choice-text').evaluateAll((els) => els.map((e) => e.getAttribute('lang')))
    expect(langs.sort()).toEqual(q.choices.map((c) => c.lang).sort())
    if (start === 'en') expect(langs).toContain('es-ES')
    await page.getByTestId('choice').first().click()
    const reveal = page.getByTestId('reveal')
    await expect(reveal.getByTestId('title-original')).toHaveAttribute('lang', 'en-US')
    await expect(reveal.getByTestId('title-mexico')).toHaveAttribute('lang', 'es-MX')
    if (q.movie.titles.spain !== null) {
      await expect(reveal.getByTestId('title-spain')).toHaveAttribute('lang', 'es-ES')
    }
  })

  test(`reveal result is announced and uses symbols, starting in ${start} (FR-019)`, async ({ page }) => {
    await startRound(page, start, 7)
    await page.getByTestId('choice').first().click()
    const line = page.getByTestId('result-line')
    await expect(line).toHaveAttribute('aria-live', 'polite')
    await expect(line).toHaveText(/^[✓✗] /)
    await expect(page.getByTestId('choice').filter({ hasText: '✓' })).toHaveCount(1)
  })
}

test('no accessibility violations on any screen (axe)', async ({ page }) => {
  await openStart(page, 2)
  await expectNoAxeViolations(page, 'start')
  await page.getByRole('button', { name: /About this game|Acerca del juego/ }).click()
  await expectNoAxeViolations(page, 'start + about')
  await page.getByLabel('Español', { exact: true }).check()
  await page.getByRole('button', { name: /^(Play|Jugar)$/ }).click()
  await expectNoAxeViolations(page, 'question')
  await page.getByTestId('choice').first().click()
  await expectNoAxeViolations(page, 'reveal')
  await page.getByTestId('next').click()
  for (let i = 1; i < total; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
  await expectNoAxeViolations(page, 'results')
})

test('no network requests after the page loads, including a report (FR-020)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => {} })
  })
  await openStart(page, 6)
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await startRoundFromStart(page)
  await page.getByTestId('choice').first().click()
  await page.getByTestId('report').click()
  await page.getByTestId('next').click()
  for (let i = 1; i < total; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
  expect(requests).toEqual([])
})

async function startRoundFromStart(page: Page) {
  await page.getByLabel('English', { exact: true }).check()
  await page.getByRole('button', { name: /^(Play|Jugar)$/ }).click()
}
