import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, config, expectedRound, next, openStart, startRound } from './helpers.ts'

const total = config.classic.questionsPerRound

async function expectNoAxeViolations(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
}

test('a full round can be played with the keyboard alone (FR-017)', async ({ page, browserName, isMobile }) => {
  test.skip(isMobile || browserName !== 'chromium', 'keyboard play is checked on desktop')
  await openStart(page, 4)
  // Focus starts on the preselected language option; Space selects, Tab reaches Play.
  await expect(page.getByLabel('Español', { exact: true })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: /reto de hoy/ })).toBeVisible()
  for (let i = 0; i < 5; i++) {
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
    await expect(page.getByTestId('reveal')).toHaveCount(0)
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
    // Before the lock every choice shares the answer language's tag, so es-ES can't give Spain away.
    const before = await page.getByTestId('choice-text').evaluateAll((els) => els.map((e) => e.getAttribute('lang')))
    expect(before).toEqual(Array(4).fill(start === 'en' ? 'es-MX' : 'en-US'))
    await page.getByTestId('choice').first().click()
    await expect(page.getByTestId('reveal')).toBeVisible()
    // After the lock each choice carries its real tag.
    const after = await page.getByTestId('choice-text').evaluateAll((els) => els.map((e) => e.getAttribute('lang')))
    expect(after).toEqual(q.choices.map((c) => c.lang))
    if (start === 'en') expect(after).toContain('es-ES')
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
  await next(page)
  for (let i = 1; i < total; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
  await expectNoAxeViolations(page, 'results')
  const bar = page.getByRole('progressbar')
  await expect(bar).toHaveAttribute('aria-valuetext', /^\d+ de \d+ XP para el nivel \d+$/)
})

test('a first visit reaches the first question with two simple API requests (research R12)', async ({ page }) => {
  const api: { method: string; path: string; headers: Record<string, string>; body: string | null }[] = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.port === '8787') api.push({ method: r.method(), path: url.pathname, headers: r.headers(), body: r.postData() })
  })
  await openStart(page)
  await page.getByLabel('English', { exact: true }).check()
  await page.getByRole('button', { name: /^(Play|Jugar)$/ }).click()
  await expect(page.getByTestId('question')).toBeVisible()
  expect(api.map((a) => `${a.method} ${a.path}`)).toEqual(['POST /v1/session', 'POST /v1/rounds'])
  for (const a of api) {
    // A CORS simple request: text/plain body and no custom headers, so no preflight.
    expect(a.headers['content-type']).toBe('text/plain;charset=UTF-8')
    expect(Object.keys(a.headers).filter((h) => h.startsWith('x-'))).toEqual([])
  }
  // The device ID travels only in the body, never in a URL.
  const deviceId = await page.evaluate(() => localStorage.getItem('ntwic.v1.device'))
  expect(deviceId).toBeTruthy()
  expect(JSON.parse(api[1].body!).deviceId).toBe(deviceId)
})
