import { expect, test } from '@playwright/test'
import { answerAndContinue, config, expectedRound, label, openStart, startRound } from './helpers.ts'

const total = config.classic.questionsPerRound

for (const start of ['en', 'es'] as const) {
  test.describe(`Classic round starting in ${start} (spec US1)`, () => {
    test('start screen offers both languages, each in its own language (scenario 1)', async ({ page }) => {
      await openStart(page)
      await expect(page.getByLabel('English', { exact: true })).toBeVisible()
      await expect(page.getByLabel('Español', { exact: true })).toBeVisible()
    })

    test('prompt and choices follow the starting language (scenarios 2-3)', async ({ page }) => {
      const seed = 21
      const round = expectedRound(seed, start)
      await startRound(page, start, seed)
      const q = round[0]
      const prompt = page.getByTestId('prompt-title')
      await expect(prompt).toHaveText(q.prompt.title)
      await expect(prompt).toHaveAttribute('lang', start === 'en' ? 'en-US' : 'es-MX')
      await expect(page.getByTestId('prompt-meta')).toContainText(String(q.movie.year))
      await expect(page.getByTestId('choice')).toHaveCount(config.choices.perQuestion)
      const texts = await page.getByTestId('choice-text').allTextContents()
      expect(texts.sort()).toEqual(q.choices.map((c) => c.text).sort())
    })

    test('a tap locks the answer and a double tap changes nothing (scenario 4, FR-010)', async ({ page }) => {
      await startRound(page, start, 5)
      const choices = page.getByTestId('choice')
      await choices.nth(1).dblclick()
      await expect(page.getByTestId('reveal')).toBeVisible()
      for (let i = 0; i < 4; i++) await expect(choices.nth(i)).toHaveAttribute('aria-disabled', 'true')
      await choices.nth(2).click({ force: true })
      await expect(page.getByTestId('reveal-choice').filter({ hasText: /Your pick|Tu respuesta/ })).toHaveCount(1)
      await expect(page.getByTestId('choice').nth(1)).toHaveAttribute('data-picked', 'true')
    })

    test('reveal card shows all titles and labels every wrong choice (scenario 5)', async ({ page }) => {
      const seed = 21
      const round = expectedRound(seed, start)
      // The seed must cover the kept-original case (Pulp Fiction, spain: null).
      expect(round.some((q) => q.movie.titles.spain === null)).toBe(true)
      await startRound(page, start, seed)
      for (let i = 0; i < round.length; i++) {
        const q = round[i]
        await page.getByTestId('choice').first().click()
        const reveal = page.getByTestId('reveal')
        await expect(reveal.getByTestId('title-original')).toHaveText(q.movie.titles.original)
        await expect(reveal.getByTestId('title-mexico')).toHaveText(q.movie.titles.mexico)
        if (q.movie.titles.spain === null) {
          await expect(reveal.getByTestId('title-spain')).toHaveText(/Spain kept the original title|España dejó el título original/)
        } else {
          await expect(reveal.getByTestId('title-spain')).toHaveText(q.movie.titles.spain)
        }
        const wrong = reveal.locator('[data-testid="reveal-choice"][data-correct="false"]')
        await expect(wrong).toHaveCount(config.choices.perQuestion - 1)
        for (const item of await wrong.all()) {
          await expect(item.getByTestId('source-labels')).not.toBeEmpty()
        }
        await page.getByTestId('next').click()
      }
      await expect(page.getByTestId('results')).toBeVisible()
    })

    test('results show N of 10 right with play again and change language (scenario 6)', async ({ page }) => {
      await startRound(page, start, 3)
      for (let i = 0; i < total; i++) await answerAndContinue(page, 0)
      await expect(page.getByTestId('score')).toHaveText(
        start === 'en' ? new RegExp(`^\\d+ of ${total} right$`) : new RegExp(`^\\d+ de ${total} correctas$`),
      )
      await page.getByRole('button', { name: /Play again|Jugar otra vez/ }).click()
      await expect(page.getByTestId('question')).toBeVisible()
      await expect(page.getByTestId('progress')).toContainText('1')
      for (let i = 0; i < total; i++) await answerAndContinue(page, 1)
      await page.getByRole('button', { name: /Change language|Cambiar idioma/ }).click()
      await expect(page.getByTestId('start')).toBeVisible()
    })

    test('report this title uses the share sheet with the movie details (FR-021)', async ({ page }) => {
      await page.addInitScript(() => {
        ;(window as unknown as { __shared: unknown[] }).__shared = []
        Object.defineProperty(navigator, 'share', {
          configurable: true,
          value: async (data: unknown) => {
            ;(window as unknown as { __shared: unknown[] }).__shared.push(data)
          },
        })
      })
      const seed = 21
      const q = expectedRound(seed, start)[0]
      await startRound(page, start, seed)
      await page.getByTestId('choice').first().click()
      await page.getByTestId('report').click()
      const shared = (await page.evaluate(() => (window as unknown as { __shared: { text: string }[] }).__shared)) as {
        text: string
      }[]
      expect(shared).toHaveLength(1)
      expect(shared[0].text).toContain(q.movieId)
      expect(shared[0].text).toContain(q.movie.titles.mexico)
      expect(shared[0].text).toContain(start === 'en' ? 'starting in English' : 'empezando en español')
      await expect(page.getByTestId('reveal')).toBeVisible()
      await expect(page.getByTestId('progress')).toContainText('1')
    })

    test('report falls back to the clipboard when sharing is unavailable (FR-021)', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium-only in Playwright')
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
      })
      const seed = 21
      const q = expectedRound(seed, start)[0]
      await startRound(page, start, seed)
      await page.getByTestId('choice').first().click()
      await page.getByTestId('report').click()
      await expect(page.getByTestId('report-status')).toHaveText(/Copied|Copiado/)
      const clip = await page.evaluate(() => navigator.clipboard.readText())
      expect(clip).toContain(q.movieId)
    })
  })
}

test('reloading mid-round returns to Start and discards the round (edge case)', async ({ page }) => {
  await startRound(page, 'en', 9)
  await answerAndContinue(page, 0)
  await expect(page.getByTestId('progress')).toContainText('2')
  await page.reload()
  await expect(page.getByTestId('start')).toBeVisible()
})

test('portrait 360×640: four choices fit without scrolling and long titles wrap', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const seed = [...Array(200).keys()].find((s) =>
    expectedRound(s, 'en').some((q) => q.movieId === 'eternal-sunshine-of-the-spotless-mind-2004'),
  )!
  const round = expectedRound(seed, 'en')
  await startRound(page, 'en', seed)
  for (const q of round) {
    const last = page.getByTestId('choice').last()
    const box = await last.boundingBox()
    expect(box, q.movieId).not.toBeNull()
    expect(box!.y + box!.height, `${q.movieId}: last choice below the fold`).toBeLessThanOrEqual(640)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(overflow, `${q.movieId}: horizontal overflow`).toBe(false)
    if (q.movieId === 'eternal-sunshine-of-the-spotless-mind-2004') {
      const lines = await page.getByTestId('prompt-title').evaluate((el) => {
        const lh = parseFloat(getComputedStyle(el).lineHeight)
        return Math.round(el.getBoundingClientRect().height / lh)
      })
      expect(lines).toBeGreaterThan(1)
    }
    await page.getByTestId('choice').first().click()
    await page.getByTestId('next').click()
  }
  await expect(page.getByRole('button', { name: label.play })).toHaveCount(0)
})
