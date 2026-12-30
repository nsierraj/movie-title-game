// Private groups in the browser (specs/010-family-groups). Nicknames are unique in the whole database,
// so each attempt has its own; each test that plays has its own dates.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test'
import { answerAndContinue, chooseLanguage, menu, startRound } from './helpers.ts'

const attempt = (info: TestInfo) => 4 * info.repeatEachIndex + 2 * info.retry + (info.project.name === 'desktop-chromium' ? 0 : 1)
const at = (info: TestInfo, date: string) => `${2054 + attempt(info)}-${date}T17:00:00Z`
const named = (info: TestInfo, name: string) => `${name} ${attempt(info)}`
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const rows = (page: Page) => page.locator('.board-table tbody tr')
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const other = async (browser: Browser, info: TestInfo) => (await browser.newContext(info.project.use)).newPage()
const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)

async function open(page: Page, now: string) {
  await page.goto(`./?now=${now}`)
  // The same address again is a reload, which stays in its section.
  await page.getByTestId('menu').getByRole('button').first().click()
  await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./)
  await chooseLanguage(page, 'en')
}
async function playDaily(page: Page, now: string) {
  await open(page, now)
  await button(page, "Play today's challenge").click()
  for (let i = 0; i < 5; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
}
/** From the start screen: a new group, by someone without a nickname. Returns its code. */
async function create(page: Page, name: string, nickname: string): Promise<string> {
  await button(page, 'Leaderboard').click()
  await button(page, 'Create a group').click()
  await page.getByLabel('Group name').fill(name)
  await page.getByLabel('Your nickname').fill(nickname)
  await button(page, 'Create group').click()
  await expect(heading(page, name)).toBeFocused()
  return (await page.getByTestId('group-code').textContent())!
}
/** Open a link as someone new would. The page starts in Spanish. */
async function follow(page: Page, code: string, now: string) {
  await page.goto(`./?now=${now}#g=${code}`)
  await button(page, 'English').click()
}

test('a family: create, share the link, join, and see only each other', async ({ page, browser }, info) => {
  const now = at(info, '01-10')
  await open(page, now)
  await button(page, 'Leaderboard').click()
  await button(page, 'Create a group').click()
  await expect(page.getByLabel('Group name')).toBeFocused()
  await noViolations(page, 'new group')
  await button(page, 'Create group').click()
  await expect(page.getByRole('alert').first()).toHaveText('Use 2 to 25 letters, numbers, spaces, hyphens, periods or apostrophes.')
  await expect(page.getByLabel('Group name')).toBeFocused()
  await page.getByLabel('Group name').fill('Familia Sierra')
  await button(page, 'Create group').click()
  await expect(page.getByLabel('Your nickname')).toBeFocused()
  await page.getByLabel('Your nickname').fill(named(info, 'Tia Lupe'))
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await button(page, 'Create group').click()
  await expect(heading(page, 'Familia Sierra')).toBeFocused()
  await noViolations(page, 'group')
  await page.screenshot({ path: info.outputPath('group.png'), fullPage: true })

  // What the share button hands over.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: { text: string }) => void ((window as any).shared = d.text) })
  })
  await button(page, 'Share the invite').click()
  const code = (await page.getByTestId('group-code').textContent())!
  const shared = await page.evaluate(() => (window as any).shared as string)
  expect(shared).toBe(`Join my group Familia Sierra in That's Not What It's Called\nhttp://localhost:4173/movie-title-game/#g=${code.replace('-', '')}`)

  const second = await other(browser, info)
  await second.goto(`./?now=${now}#g=${code.replace('-', '')}`)
  await expect(heading(second, 'Te invitaron a Familia Sierra')).toBeFocused()
  await noViolations(second, 'invite')
  await second.screenshot({ path: info.outputPath('invite.png'), fullPage: true })
  await second.reload() // the invite isn't lost
  await button(second, 'English').click()
  await expect(second.getByText('People in the group: 1')).toBeVisible()
  await second.getByLabel('Your nickname').fill(named(info, 'Tia Lupe'))
  await button(second, 'Join the group').click()
  await expect(second.getByRole('alert').first()).toHaveText('That nickname is taken. Try another.')
  await second.getByLabel('Your nickname').fill(named(info, 'Tío Toño'))
  await button(second, 'Join the group').click()
  await expect(heading(second, 'Leaderboard')).toBeFocused()
  expect(second.url()).not.toContain('#')
  await expect(second.getByLabel('Show', { exact: true }).locator('option:checked')).toHaveText('Familia Sierra')

  await playDaily(second, now)
  await expect(second.getByTestId('group-place')).toHaveText('Familia Sierra, your place today: 1')
  await expect(second.getByTestId('board-place')).toHaveCount(0)
  await expect(second.getByTestId('nickname-form')).toHaveCount(0)
  await playDaily(page, now)
  await button(page, 'See the leaderboard').click()
  await expect(rows(page)).toHaveCount(2)
  await noViolations(page, 'group board')
  await page.screenshot({ path: info.outputPath('board.png'), fullPage: true })

  // Neither is on the public board, until one asks to be.
  await page.getByLabel('Show', { exact: true }).selectOption('Everyone')
  await expect(page.getByTestId('board-empty')).toBeVisible()
  await expect(page.getByTestId('board-hidden')).toBeVisible()
  await button(page, 'Show me on the public leaderboard').click()
  await expect(rows(page)).toHaveCount(1)
  await button(page, 'Leave the public leaderboard').click()
  await expect(page.getByTestId('question-note')).toBeFocused()
  await button(page, 'Yes, leave').click()
  await expect(page.getByTestId('board-empty')).toBeVisible()
  await expect(page.getByTestId('nickname-heading')).toHaveText(`Your nickname: ${named(info, 'Tia Lupe')}`)
  await second.context().close()
})

test('the manager renames, removes someone and changes the invite; the other finds out', async ({ page, browser }, info) => {
  const now = at(info, '03-10')
  await open(page, now)
  const code = await create(page, 'Primos', named(info, 'Jefa'))
  const second = await other(browser, info)
  await follow(second, code, now)
  await second.getByLabel('Your nickname').fill(named(info, 'Primo'))
  await button(second, 'Join the group').click()
  await button(second, 'See the group and invite people').click()
  await expect(heading(second, 'Primos')).toBeVisible()
  for (const name of ["Change the group's name", 'Change the invite', 'Delete the group', 'Remove']) await expect(button(second, name)).toHaveCount(0)
  await button(second, 'Back').click()

  await button(page, 'Back').click()
  await button(page, 'See the group and invite people').click()
  await button(page, "Change the group's name").click()
  await expect(page.getByLabel('Group name')).toHaveValue('Primos')
  await page.getByLabel('Group name').fill('Los primos')
  await button(page, 'Save').press('Enter')
  await expect(heading(page, 'Los primos')).toBeFocused()

  await button(page, `Remove ${named(info, 'Primo')}`).press('Enter')
  await expect(page.getByTestId('question-note')).toBeFocused()
  await noViolations(page, 'remove question')
  await button(page, 'Yes, remove').press('Enter')
  await expect(page.locator('.member-list li')).toHaveCount(1)
  await expect(page.getByTestId('group-code')).not.toHaveText(code)

  // Whoever was removed lands on the public board, and the old link says so.
  await button(second, "This week's Survival").click()
  await expect(second.getByLabel('Show', { exact: true })).toHaveCount(0)
  await expect(second.getByTestId('board-empty')).toBeVisible()
  await second.goto(`./?now=${now}#g=${code}`)
  await expect(second.getByRole('alert')).toHaveText("That invite doesn't work. Check the code or ask for a new one.")
  await button(second, 'Not now').click()
  await expect(second.getByTestId('board-screen')).toBeVisible() // where it was

  await button(page, 'Delete the group').click()
  await button(page, 'Yes, delete it').click()
  await expect(heading(page, 'Leaderboard')).toBeFocused()
  await expect(page.getByLabel('Show', { exact: true })).toHaveCount(0)
  await second.context().close()
})

test('a typed code works too, and someone already in goes straight to the group', async ({ page, browser }, info) => {
  const now = at(info, '05-10')
  await open(page, now)
  const code = await create(page, 'Amigos', named(info, 'Uno'))
  const second = await other(browser, info)
  await open(second, now)
  await button(second, 'Leaderboard').click()
  await button(second, 'I have a group code').click()
  await expect(second.getByLabel('Group code')).toBeFocused()
  await second.getByLabel('Group code').fill('nope')
  await second.getByLabel('Group code').press('Enter')
  await expect(second.getByRole('alert')).toContainText("That invite doesn't work.")
  await noViolations(second, 'code form')
  await second.getByLabel('Group code').fill(code.toLowerCase())
  await second.getByLabel('Group code').press('Enter')
  await expect(heading(second, "You're invited to Amigos")).toBeFocused()
  await button(second, 'Not now').click()
  await expect(heading(second, 'Leaderboard')).toBeVisible()

  await page.goto(`./?now=${now}#g=${code}`)
  await expect(page.getByTestId('board-screen')).toBeVisible()
  await expect(page.getByLabel('Show', { exact: true }).locator('option:checked')).toHaveText('Amigos')
  await second.context().close()
})

test('a link opened in the middle of a round keeps the round, and works in a tab already open', async ({ page, browser }, info) => {
  const now = at(info, '07-10')
  await open(page, now)
  const code = await create(page, 'Pausa', named(info, 'Dos'))
  const second = await other(browser, info)
  await startRound(second, 'en', 7)
  await answerAndContinue(second)
  const title = await second.getByTestId('question').getByRole('heading').first().textContent()
  await second.evaluate((c) => void (location.hash = `#g=${c}`), code)
  await expect(heading(second, "You're invited to Pausa")).toBeVisible()
  await second.reload()
  await expect(heading(second, "You're invited to Pausa")).toBeVisible()
  await second.getByLabel('Your nickname').fill(named(info, 'Tres'))
  await button(second, 'Join the group').click()
  await expect(second.getByTestId('board-screen')).toBeVisible()
  await menu(second, 'Play').click()
  await button(second, 'Keep playing').click()
  await expect(second.getByTestId('question').getByRole('heading').first()).toHaveText(title!)
  await answerAndContinue(second)
  await second.context().close()
})

test('in Spanish, with the longest names, it fits a small phone', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(`./?now=${at(info, '09-10')}`)
  await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./)
  await menu(page, 'Tabla').click()
  await button(page, 'Crear un grupo').click()
  await fits(page)
  await page.getByLabel('Nombre del grupo').fill('W'.repeat(25))
  await page.getByLabel('Tu apodo').fill(`WWWWWWWWWWW ${attempt(info)}`)
  await button(page, 'Crear grupo').click()
  await expect(heading(page, 'W'.repeat(25))).toBeVisible()
  await fits(page)
  await noViolations(page, 'Spanish group')
  await button(page, 'Salir del grupo').click()
  await expect(page.getByTestId('question-note')).toHaveText('Desapareces de la tabla de este grupo. Tu progreso se queda.')
  await fits(page)
  await button(page, 'Cancelar').click()
  await button(page, 'Regresar').click()
  await expect(page.getByTestId('board-empty')).toBeVisible()
  await fits(page)
  expect((await page.getByLabel('Ver', { exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.screenshot({ path: info.outputPath('small.png'), fullPage: true })
})
