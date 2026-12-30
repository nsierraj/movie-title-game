// Leaderboards in the browser (specs/004-leaderboards). Boards are shared by every device, so each
// test has its own month, and each attempt its own year and nicknames.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test'
import { answerAndContinue, chooseLanguage, menu, playButton } from './helpers.ts'

/** A number of its own for every project, retry and repeat, since all of them share one database. */
const attempt = (info: TestInfo) => 4 * info.repeatEachIndex + 2 * info.retry + (info.project.name === 'desktop-chromium' ? 0 : 1)
const at = (info: TestInfo, date: string) => `${2034 + attempt(info)}-${date}T17:00:00Z`
const named = (info: TestInfo, name: string) => `${name} ${attempt(info)}`
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page) => page.getByLabel('Your nickname', { exact: true })
const rows = (page: Page) => page.locator('.board-table tbody tr')
const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])

async function open(page: Page, now: string, lang: 'en' | 'es' = 'en') {
  await page.goto(`./?now=${now}`)
  // The same address again is a reload, which stays in its section.
  await page.getByTestId('menu').getByRole('button').first().click()
  await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./)
  await chooseLanguage(page, lang)
}
async function playDaily(page: Page, now: string) {
  await open(page, now)
  await button(page, "Play today's challenge").click()
  for (let i = 0; i < 5; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
}
async function join(page: Page, name: string) {
  await field(page).fill(name)
  await button(page, 'Join').click()
}
const other = async (browser: Browser, info: TestInfo) => (await browser.newContext(info.project.use)).newPage()

test('join from the results; a second player sees both, and the winner is told the next day', async ({ page, browser }, info) => {
  const [now, tomorrow] = [at(info, '01-10'), at(info, '01-11')]
  await playDaily(page, now)
  await expect(page.getByTestId('score')).toBeFocused() // the offer doesn't take over
  await noViolations(page, 'offer')

  await join(page, 'x')
  await expect(page.getByRole('alert')).toHaveText('Use 2 to 15 letters, numbers, spaces, hyphens, periods or apostrophes.')
  await join(page, 'sh1t')
  await expect(page.getByRole('alert')).toHaveText("That nickname isn't allowed. Try another.")
  await expect(field(page)).toHaveValue('sh1t')
  await expect(field(page)).toBeFocused()
  await noViolations(page, 'form error')
  await join(page, named(info, 'Ana'))
  await expect(page.getByTestId('board-place')).toHaveText('Your place today: 1')
  await expect(page.getByTestId('board-place')).toBeFocused()

  const second = await other(browser, info)
  await playDaily(second, now)
  await join(second, named(info, 'ANÁ'))
  await expect(second.getByRole('alert')).toHaveText('That nickname is taken. Try another.')
  await join(second, named(info, 'Beto'))
  await expect(second.getByTestId('board-place')).toHaveText(/^Your place today: [12]$/)
  await button(second, 'See the leaderboard').click()
  await expect(second.getByRole('heading', { level: 1, name: 'Leaderboard' })).toBeFocused()
  await expect(rows(second)).toHaveCount(2)
  await expect(second.locator('.is-you')).toContainText(`${named(info, 'Beto')} (you)`)
  await expect(second.getByTestId('board-your-place')).toBeInViewport()
  await noViolations(second, 'board')
  const winner = (await rows(second).first().getByRole('rowheader').textContent())!.replace(' (you)', '')
  // The phone's Back goes to the results, place included.
  await second.goBack()
  await expect(second.getByTestId('board-place')).toBeVisible()

  const [won, lost] = winner === named(info, 'Ana') ? [page, second] : [second, page]
  await open(lost, tomorrow)
  await expect(lost.getByText('New since last time: Blockbuster')).toHaveCount(0)
  await open(won, tomorrow)
  await expect(won.getByText('Blockbuster')).toBeVisible()
  await button(won, 'Leaderboard').click()
  await expect(won.getByTestId('board-previous')).toContainText(`First place yesterday: ${winner}`)
  await expect(won.getByTestId('board-empty')).toBeVisible()
  await noViolations(won, 'empty board')
  await open(won, tomorrow)
  await expect(won.getByText('Blockbuster')).toHaveCount(0)
  await second.context().close()
})

test('declining shrinks the offer to a link for good', async ({ page }, info) => {
  await playDaily(page, at(info, '03-10'))
  await button(page, 'No, thanks').click()
  await expect(page.getByTestId('nickname-form')).toHaveCount(0)
  await expect(button(page, 'Join the leaderboard')).toBeFocused()
  await playDaily(page, at(info, '03-11'))
  await expect(page.getByTestId('nickname-form')).toHaveCount(0)
  await button(page, 'Join the leaderboard').click()
  await expect(field(page)).toBeFocused()
})

test('Survival has its own board, and Classic none', async ({ page }, info) => {
  const now = at(info, '05-10')
  await open(page, now)
  await page.getByRole('radio', { name: 'Survival' }).check()
  await playButton(page).click()
  await expect(page.getByTestId('question')).toBeVisible()
  while ((await page.getByTestId('results').count()) === 0) await answerAndContinue(page, 0)
  await join(page, named(info, 'Zoe'))
  await expect(page.getByTestId('board-place')).toHaveText('Your place this week: 1')
  await button(page, 'See the leaderboard').click()
  await expect(button(page, "This week's Survival")).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('board-best')).toHaveText(/^Your best: \d+$/)
  await expect(rows(page)).toHaveCount(1)
  await button(page, "Today's challenge").click()
  await expect(page.getByTestId('board-empty')).toBeVisible()

  await open(page, now)
  await page.getByRole('radio', { name: 'Classic' }).check()
  await playButton(page).click()
  for (let i = 0; i < 10; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
  await expect(page.getByTestId('board-note')).toHaveCount(0)
})

test('change the nickname, then leave, by keyboard', async ({ page }, info) => {
  await playDaily(page, at(info, '07-10'))
  await field(page).fill(named(info, 'Primera'))
  await field(page).press('Enter')
  await expect(page.getByTestId('board-place')).toBeVisible()
  await button(page, 'See the leaderboard').press('Enter')
  await expect(rows(page)).toHaveCount(1)
  await button(page, 'Change nickname').press('Enter')
  await expect(field(page)).toBeFocused()
  await field(page).fill(named(info, 'Segunda'))
  await field(page).press('Enter')
  await expect(rows(page)).toContainText([`${named(info, 'Segunda')} (you)`])
  await expect(page.getByTestId('nickname-heading')).toBeFocused()
  await button(page, 'Leave the leaderboards').press('Enter')
  await noViolations(page, 'leave question')
  await button(page, 'Yes, leave').press('Enter')
  await expect(page.getByTestId('board-empty')).toBeVisible()
  await expect(page.getByTestId('nickname-heading')).toHaveText('Join the leaderboard')
})

test('in Spanish, without a nickname, a board can be read and fits a small phone', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, at(info, '09-10'), 'es')
  await menu(page, 'Tabla').click()
  await expect(page.getByTestId('board-empty')).toHaveText('Todavía no hay nadie. Termina el reto de hoy y estrena la tabla.')
  await expect(page.getByTestId('board-closes')).toHaveText(/^Cierra: /)
  await page.route('**/v1/board', (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        kind: 'survival', period: '2034-09-04', closesAt: '2034-09-11T04:00:00Z', more: false, you: null, best: null, previous: null,
        rows: [{ rank: 1, name: 'WWWWWWWWWWWWWWW', score: 123456, ms: 7265300, you: false }],
      },
    }),
  )
  await button(page, 'Supervivencia de la semana').click()
  await expect(rows(page)).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await noViolations(page, 'Spanish board')
  await menu(page, 'Jugar').click()
  await expect(page.getByTestId('start')).toBeVisible()
})

test('a board that fails to load says so and can be tried again', async ({ page }, info) => {
  await open(page, at(info, '11-10'))
  await page.route('**/v1/board', (route) => route.fulfill({ status: 400, headers: { 'Access-Control-Allow-Origin': '*' }, json: { error: 'x' } }))
  await button(page, 'Leaderboard').click()
  await expect(page.getByText("The leaderboard didn't load.")).toBeVisible()
  await page.unroute('**/v1/board')
  await button(page, 'Try again').click()
  await expect(page.getByTestId('board-empty')).toBeVisible()
})
