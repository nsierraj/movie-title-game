import { expect, test } from '@playwright/test'
import { answerAndContinue, config, correctIndex, expectedRound, next, openStart, playButton, startRound } from './helpers.ts'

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
      await expect(page.getByTestId('choice').filter({ hasText: /Your pick|Tu respuesta/ })).toHaveCount(1)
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
        const wrong = page.locator('[data-testid="choice"][data-correct="false"]')
        await expect(wrong).toHaveCount(config.choices.perQuestion - 1)
        for (const item of await wrong.all()) {
          await expect(item.getByTestId('source-labels')).not.toBeEmpty()
        }
        await next(page)
      }
      await expect(page.getByTestId('results')).toBeVisible()
    })

    test('an all-right round: status bar, points, combo, results and level after a reload (step 2 US1)', async ({ page }) => {
      const seed = 3
      const round = expectedRound(seed, start)
      await startRound(page, start, seed)
      await expect(page.getByTestId('hud-score')).toHaveText(start === 'en' ? 'Score: 0' : 'Puntos: 0')
      await expect(page.getByTestId('hud-combo')).toHaveCount(0)
      const expectedPoints = [100, 100, 150, 150, 225, 300, 300, 300, 600, 600]
      for (let i = 0; i < round.length; i++) {
        await page.getByTestId('choice').nth(correctIndex(round[i])).click()
        await expect(page.getByTestId('reveal-points')).toContainText(`+${expectedPoints[i]}`)
        // The combo shows once the multiplier is above ×1 (from the third right answer).
        await expect(page.getByTestId('reveal-combo')).toHaveCount(i >= 2 ? 1 : 0)
        await next(page)
      }
      await expect(page.getByTestId('score')).toHaveText(start === 'en' ? '2825 points' : '2825 puntos')
      await expect(page.getByTestId('results-right')).toHaveText(start === 'en' ? '10 right' : '10 correctas')
      await expect(page.getByTestId('results-xp')).toHaveText('+282 XP')
      await expect(page.getByTestId('results-level-up')).toBeVisible()
      await expect(page.getByTestId('results-best')).toHaveText(start === 'en' ? /^Your best: \d+$/ : /^Tu récord: \d+$/) // none before to beat
      await expect(page.getByRole('progressbar')).toHaveAttribute(
        'aria-valuetext',
        start === 'en' ? '182 of 200 XP to level 3' : '182 de 200 XP para el nivel 3',
      )
      const levelText = await page.getByTestId('level').textContent()
      await page.reload()
      await expect(page.getByTestId('start-level')).toHaveText(levelText!)
    })

    test('results offer play again and change mode or language (scenario 6)', async ({ page }) => {
      await startRound(page, start, 3)
      for (let i = 0; i < total; i++) await answerAndContinue(page, 0)
      await expect(page.getByTestId('results-right')).toHaveText(start === 'en' ? /^\d+ right$/ : /^\d+ correctas$/)
      await page.getByRole('button', { name: /Play again|Jugar otra vez/ }).click()
      await expect(page.getByTestId('question')).toBeVisible()
      await expect(page.getByTestId('progress')).toContainText('1')
      for (let i = 0; i < total; i++) await answerAndContinue(page, 1)
      await page.getByRole('button', { name: /Change mode or language|Cambiar modo o idioma/ }).click()
      await expect(page.getByTestId('start')).toBeVisible()
    })

    test('one tap reports the title, and a later round on the same movie says so (step 2 US4)', async ({ page }) => {
      const seed = 21
      const { movie } = expectedRound(seed, start)[0]
      await startRound(page, start, seed)
      await page.getByTestId('choice').first().click()
      const button = page.getByTestId('report')
      const status = page.getByTestId('report-status')
      const sent = page.waitForRequest('**/v1/reports')
      await expect(page.getByTestId('result-line')).toBeFocused() // the card takes focus first
      await button.focus()
      await page.keyboard.press('Enter')
      expect(Object.keys((await sent).postDataJSON()).sort()).toEqual(['deviceId', 'idx', 'roundId'])
      await expect(status).toHaveText(start === 'en' ? "Thanks. We'll check this title." : 'Gracias. Vamos a revisar este título.')
      await expect(button).toHaveAttribute('aria-disabled', 'true')
      await expect(button).toBeFocused() // so a keyboard player keeps their place

      // Play on until the movie comes back. The catalog holds under two rounds, so by round 3 it has.
      const original = page.getByTestId('title-original')
      await next(page)
      for (let i = 1; i < total * 3; i++) {
        if (await page.getByTestId('results').isVisible()) {
          await page.getByRole('button', { name: /Play again|Jugar otra vez/ }).click()
          await expect(page.getByTestId('question')).toBeVisible()
        }
        await page.getByTestId('choice').first().click()
        await expect(page.getByTestId('reveal')).toBeVisible()
        if ((await original.textContent())?.trim() === movie.titles.original) break
        await next(page)
      }
      await expect(original).toHaveText(movie.titles.original)
      await expect(button).toHaveAttribute('aria-disabled', 'false')
      await button.click()
      await expect(status).toHaveText(start === 'en' ? 'You already reported this title.' : 'Ya reportaste este título.')
      await expect(button).toHaveAttribute('aria-disabled', 'true')
    })
  })
}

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
    expect(box!.y + box!.height, `${q.movieId}: last choice under the menu`).toBeLessThanOrEqual((await page.getByTestId('menu').boundingBox())!.y)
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
    await next(page)
  }
  await expect(playButton(page)).toHaveCount(0)
})
