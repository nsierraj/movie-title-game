// Survival, played in the browser (spec US2).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { approved, config, label, next, openStart } from './helpers.ts'

const { lives } = config.survival

/** Whichever choice is wrong (or right) for the movie on screen, starting in English. */
async function choose(page: Page, right: boolean) {
  const title = await page.getByTestId('prompt-title').textContent()
  const movie = approved.find((m) => m.titles.original === title)!
  const texts = await page.getByTestId('choice-text').allTextContents()
  const correct = texts.indexOf(movie.titles.mexico)
  expect(correct).toBeGreaterThanOrEqual(0)
  await page.getByTestId('choice').nth(right ? correct : (correct + 1) % 4).click()
  await expect(page.getByTestId('reveal')).toBeVisible()
}

async function startSurvival(page: Page) {
  await openStart(page)
  await page.getByLabel('English', { exact: true }).check()
  await page.getByRole('radio', { name: 'Survival' }).check()
  await page.getByRole('button', { name: label.play }).click()
  await expect(page.getByTestId('question')).toBeVisible()
}

test('choose Survival with the keyboard and see the lives', async ({ page }) => {
  await openStart(page)
  await page.getByLabel('English', { exact: true }).check()
  const classic = page.getByRole('radio', { name: 'Classic' })
  await expect(classic).toBeChecked()
  await expect(classic).toHaveAccessibleDescription('10 movies, easy to hard.')
  await classic.focus()
  await page.keyboard.press('ArrowDown')
  const survival = page.getByRole('radio', { name: 'Survival' })
  await expect(survival).toBeChecked()
  await expect(survival).toHaveAccessibleDescription('Keep going until you miss 3.')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: label.play }).focus()
  await page.keyboard.press('Enter')

  await expect(page.getByTestId('question')).toBeVisible()
  await expect(page.getByTestId('progress')).toHaveText('Movie 1')
  await expect(page.getByTestId('hud-lives')).toContainText(`Lives: ${lives} of ${lives}`)
  await expect(page.getByTestId('hud-hearts')).toHaveText('♥'.repeat(lives))
  await expect(page.getByTestId('hud-hearts')).toHaveAttribute('aria-hidden', 'true')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('three misses end the run, and the mode is remembered', async ({ page }) => {
  await startSurvival(page)
  await choose(page, true)
  await expect(page.getByTestId('life-lost')).toHaveCount(0)
  await next(page)
  for (let left = lives - 1; left >= 0; left--) {
    await choose(page, false)
    await expect(page.getByTestId('life-lost')).toHaveText(`You lost a life. ${left} left.`)
    await expect(page.getByTestId('hud-lives')).toContainText(`Lives: ${left} of ${lives}`)
    await expect(page.getByTestId('next')).toHaveText(left === 0 ? 'See results' : 'Next movie')
    await next(page)
  }
  await expect(page.getByTestId('results')).toBeVisible()
  await expect(page.getByTestId('results-right')).toHaveText('1 right')
  await expect(page.getByTestId('results-best')).toHaveText('New personal best!')
  await expect(page.getByTestId('results-completed')).toHaveCount(0)

  await page.reload()
  await expect(page.getByTestId('start')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Survival' })).toBeChecked()
  await page.getByRole('button', { name: label.play }).click()
  await expect(page.getByTestId('hud-lives')).toBeVisible()
})

test('Play again keeps the mode; a run through every movie says so', async ({ page }) => {
  await startSurvival(page)
  for (let i = 0; i < lives; i++) {
    await choose(page, false)
    await next(page)
  }
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByTestId('hud-lives')).toBeVisible()
  for (let i = 0; i < approved.length; i++) {
    await choose(page, true)
    if (i === approved.length - 1) await expect(page.getByTestId('next')).toHaveText('See results')
    await next(page)
  }
  await expect(page.getByTestId('results-completed')).toHaveText("You've seen every movie. Nice run!")
})
