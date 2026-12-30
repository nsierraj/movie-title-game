// The menu and saved rounds (specs/012-redesign/step-1-menu.md). `?now=` months are this file's own.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Route } from '@playwright/test'
import { answerAndContinue, chooseLanguage, menu, openStart, playButton, startRound, type Section } from './helpers.ts'

const API = 'http://localhost:8787/v1'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const saved = (page: Page) => page.getByTestId('saved')
const title = (page: Page) => page.getByTestId('prompt-title').textContent()
const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)

/** Hold the replies of one API path until `release` is called. */
async function hold(page: Page, path: string) {
  let release = () => {}
  const gate = new Promise<void>((r) => (release = r))
  await page.route(`${API}${path}`, async (route: Route) => {
    const response = await route.fetch() // the server has done its part
    await gate
    await route.fulfill({ response })
  })
  return release
}

test('a round waits while the player looks at every section, and goes on at the same movie', async ({ page }) => {
  await startRound(page, 'en', 51)
  await answerAndContinue(page)
  const movie = await title(page)
  for (const [section, screen] of [['Leaderboard', 'board-screen'], ['Progress', 'progress-screen'], ['More', 'more']] as const) {
    await menu(page, section).click()
    await expect(page.getByTestId(screen)).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await expect(menu(page, section)).toHaveAttribute('aria-current', 'page')
    await expect(page.getByTestId('menu').locator('[aria-current]')).toHaveCount(1)
  }
  await menu(page, 'Play').click()
  await expect(saved(page)).toContainText(/Classic: movie 2 of 10, \d+ points/)
  await noViolations(page, 'saved round')
  // The round keeps its own language, whatever the start screen says.
  await chooseLanguage(page, 'es')
  await button(page, 'Seguir jugando').click()
  await expect(page.getByTestId('prompt-title')).toHaveText(movie!)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')

  // An answered question comes back answered.
  await page.getByTestId('choice').first().click()
  const line = await page.getByTestId('result-line').textContent()
  await menu(page, 'Play').click()
  await button(page, 'Keep playing').click()
  await expect(page.getByTestId('result-line')).toHaveText(line!)
})

test('starting another round asks first: cancel, go back to it, or start another', async ({ page }) => {
  await startRound(page, 'en', 52)
  const movie = await title(page)
  await menu(page, 'Play').click()
  await page.getByRole('radio', { name: 'Survival' }).check()
  await playButton(page).press('Enter')
  await expect(page.getByTestId('question-note')).toBeFocused()
  await noViolations(page, 'question')
  await button(page, 'Cancel').press('Enter')
  await expect(playButton(page)).toBeFocused()
  await playButton(page).click()
  await button(page, 'Go back to my round').click()
  await expect(page.getByTestId('prompt-title')).toHaveText(movie!)

  await menu(page, 'Play').click()
  await playButton(page).click()
  await button(page, 'Start another one').click()
  await expect(page.getByTestId('hud-lives')).toBeVisible()
  await menu(page, 'Play').click()
  await expect(saved(page)).toContainText('Survival: movie 1, 0 points')
})

test('a daily and a saved round wait side by side', async ({ page }) => {
  await page.goto('./?now=2030-01-10T17:00:00Z&seed=53')
  await expect(page.getByTestId('daily')).toHaveAttribute('data-status', 'available')
  await chooseLanguage(page, 'en')
  await playButton(page).click()
  await menu(page, 'Play').click()
  await button(page, "Play today's challenge").click()
  await answerAndContinue(page)
  await menu(page, 'More').click()
  await menu(page, 'Play').click()
  await expect(saved(page)).toContainText('Classic: movie 1 of 10')
  await button(page, "Continue today's challenge").click()
  await expect(page.getByTestId('progress')).toHaveText('Movie 2 of 5')
  for (let i = 1; i < 5; i++) await answerAndContinue(page)
  await expect(page.getByTestId('results')).toBeVisible()
  await menu(page, 'Play').click()
  await expect(page.getByTestId('daily')).toHaveAttribute('data-status', 'completed')
  await expect(saved(page)).toBeVisible() // finishing the daily leaves it alone
})

test('a reply that arrives after leaving does not pull the player back', async ({ page }) => {
  await startRound(page, 'en', 54)
  const answered = await hold(page, '/rounds/answer')
  await page.getByTestId('choice').first().click()
  await menu(page, 'More').click()
  answered()
  await page.waitForTimeout(400)
  await expect(page.getByTestId('more')).toBeVisible()
  await page.unroute(`${API}/rounds/answer`)
  await menu(page, 'Play').click()
  await button(page, 'Keep playing').click()
  await expect(page.getByTestId('reveal')).toBeVisible()

  const moved = await hold(page, '/rounds/next')
  await page.getByTestId('next').click()
  await menu(page, 'Leaderboard').click()
  moved()
  await page.waitForTimeout(400)
  await expect(page.getByTestId('board-screen')).toBeVisible()
  await menu(page, 'Play').click()
  await expect(saved(page)).toContainText('movie 2 of 10')
})

test('Play pressed before the server answers never drops the saved round', async ({ page }) => {
  await startRound(page, 'en', 55)
  const movie = await title(page)
  await menu(page, 'Play').click()
  await expect(saved(page)).toBeVisible()
  const ready = await hold(page, '/session')
  await page.reload() // on the start screen, so it stays there
  await playButton(page).click()
  ready()
  await expect(page.getByTestId('question-note')).toBeVisible()
  await button(page, 'Go back to my round').click()
  await expect(page.getByTestId('prompt-title')).toHaveText(movie!)
})

test("the phone's Back button goes to the previous section and never loses the round", async ({ page }) => {
  await startRound(page, 'en', 56)
  const movie = await title(page)
  await menu(page, 'Leaderboard').click()
  await menu(page, 'More').click()
  await page.goBack()
  await expect(page.getByTestId('board-screen')).toBeVisible()
  await page.goBack()
  await expect(saved(page)).toBeVisible()
  await button(page, 'Keep playing').click()
  await expect(page.getByTestId('prompt-title')).toHaveText(movie!)
  await page.goBack() // from the round itself
  await expect(saved(page)).toBeVisible()

  await menu(page, 'Leaderboard').click()
  await button(page, 'Create a group').click()
  await expect(page.getByLabel('Group name')).toBeVisible()
  await expect(menu(page, 'Leaderboard')).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(page.getByTestId('board-screen')).toBeVisible()
})

test('a round dropped in another tab leaves the start screen in order', async ({ page, context }) => {
  await startRound(page, 'en', 57)
  await menu(page, 'Play').click()
  await expect(saved(page)).toBeVisible()
  const deviceId = await page.evaluate(() => localStorage.getItem('ntwic.v1.device'))
  const tab = await context.newPage()
  await tab.goto('./')
  await expect(tab.getByTestId('question')).toBeVisible() // a new visit goes on with it
  for (let i = 0; i < 10; i++) await answerAndContinue(tab)
  expect(deviceId).toBeTruthy()
  await button(page, 'Keep playing').click()
  await expect(saved(page)).toHaveCount(0)
  await expect(page.getByTestId('start-level')).toBeVisible()
  await playButton(page).click()
  await expect(page.getByTestId('question')).toBeVisible()
})

test('a reload stays in the section, and in the round', async ({ page }) => {
  await startRound(page, 'en', 58)
  const movie = await title(page)
  for (const [section, screen] of [['Leaderboard', 'board-screen'], ['Progress', 'progress-screen'], ['More', 'more'], ['Play', 'saved']] as const) {
    await menu(page, section).click()
    await expect(page.getByTestId(screen)).toBeVisible()
    await page.reload()
    await expect(page.getByTestId(screen)).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expect(page.getByTestId(screen)).toBeVisible()
  }
  await button(page, 'Keep playing').click()
  await expect(page.getByTestId('prompt-title')).toHaveText(movie!)
  await page.reload()
  await expect(page.getByTestId('prompt-title')).toHaveText(movie!)
})

for (const [name, width, height] of [['a small phone', 320, 640], ['a computer', 1200, 800]] as const) {
  test(`the menu on ${name}: on every screen, covering nothing`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await openStart(page, 59)
    await expect(page.getByTestId('menu').getByRole('button')).toHaveText(['Jugar', 'Tabla', 'Progreso', 'Más'])
    const check = async (where: string) => {
      await noViolations(page, where)
      await fits(page)
      const box = (await page.getByTestId('menu').boundingBox())!
      expect(width < 800 ? box.y + box.height : box.x).toBe(width < 800 ? height : 0)
      for (const b of await page.getByTestId('menu').getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
      const last = (await page.locator('main > :last-child').boundingBox())!
      if (width < 800) expect(last.y + last.height, where).toBeLessThanOrEqual(box.y)
      else expect(last.x, where).toBeGreaterThanOrEqual(box.x + box.width)
      await page.evaluate(() => scrollTo(0, 0))
      await page.screenshot({ path: info.outputPath(`${where}.png`) })
    }
    await page.waitForLoadState('networkidle')
    await check('start')
    for (const section of ['Tabla', 'Progreso', 'Más'] as Section[]) {
      await menu(page, section).click()
      await page.waitForLoadState('networkidle')
      await check(section)
    }
    await menu(page, 'Jugar').click()
    await playButton(page).click()
    await expect(page.getByTestId('question')).toBeVisible()
    await check('question')
    await page.getByTestId('choice').first().click()
    await expect(page.getByTestId('reveal')).toBeVisible()
    await check('reveal')
    await menu(page, 'Jugar').click()
    await playButton(page).click()
    await check('asking')
  })
}

test('the menu works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard play is checked on desktop')
  await openStart(page, 60)
  await expect(page.getByLabel('Español', { exact: true })).toBeFocused()
  for (let i = 0; i < 20; i++) {
    if (await menu(page, 'Tabla').evaluate((el) => el === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Tabla de posiciones' })).toBeFocused()
})
