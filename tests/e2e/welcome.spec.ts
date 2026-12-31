// A new player's first screen (specs/015-welcome).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, menu, playButton } from './helpers.ts'

test.use({ storageState: { cookies: [], origins: [] } })

const welcome = (page: Page) => page.getByTestId('welcome')
const start = (page: Page) => page.getByTestId('start')
/** Nicknames are unique in the whole test database, which both browsers share. */
const nameFor = (base: string, project: string) => `${base} ${project.startsWith('mobile') ? 'M' : 'D'}`

test('a new player picks a nickname first, and the first Survival score is on the board (FR-001 to FR-004)', async ({ page }, info) => {
  const name = nameFor('Chabela', info.project.name)
  await page.goto('./')
  await expect(welcome(page)).toBeVisible()
  await expect(page.getByLabel('Español', { exact: true })).toBeFocused()
  await page.getByLabel('Tu apodo').fill('x')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toContainText('de 2 a 15')
  await page.getByLabel('Tu apodo').fill(name)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(start(page)).toBeVisible()
  await expect(page.getByTestId('joined')).toContainText(`¡Listo, ${name}!`)
  await expect(page.getByTestId('joined')).toBeFocused()

  // No score, no row.
  await menu(page, 'Tabla').click()
  await page.getByRole('button', { name: 'Supervivencia de la semana' }).click()
  await expect(page.getByTestId('nickname-heading')).toHaveText(`Tu apodo: ${name}`)
  await expect(page.getByTestId('board-screen')).toContainText('Todavía no')
  await menu(page, 'Jugar').click()
  await expect(page.getByTestId('joined')).toHaveCount(0)

  await playButton(page, 'survival').click()
  await expect(page.getByTestId('question')).toBeVisible()
  for (let i = 0; i < 20 && !(await page.getByTestId('results').isVisible()); i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('board-place')).toContainText('Tu lugar esta semana')
  await expect(page.getByTestId('nickname-form')).toHaveCount(0)

  await page.goto('./')
  await expect(start(page)).toBeVisible()
  await expect(welcome(page)).toHaveCount(0)
})

test('skipping goes straight to the game, for good, and the offer comes back after a score (FR-005, FR-006)', async ({ page }) => {
  await page.goto('./')
  await page.reload()
  await expect(welcome(page)).toBeVisible() // not answered yet
  await page.getByRole('button', { name: 'Jugar sin apodo' }).click()
  await expect(start(page)).toBeVisible()
  await expect(page.getByTestId('joined')).toHaveCount(0)
  await page.reload()
  await expect(start(page)).toBeVisible()
  await playButton(page, 'survival').click()
  await expect(page.getByTestId('question')).toBeVisible()
  for (let i = 0; i < 20 && !(await page.getByTestId('results').isVisible()); i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('nickname-form')).toBeVisible()
})

test('leaving with the menu counts as skipping', async ({ page }) => {
  await page.goto('./')
  await expect(welcome(page)).toBeVisible()
  await menu(page, 'Progreso').click()
  await expect(page.getByTestId('progress-screen')).toBeVisible()
  await menu(page, 'Jugar').click()
  await expect(start(page)).toBeVisible()
})

test('someone with a recovery code goes straight to its form (FR-007)', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Ya tengo un código de recuperación' }).click()
  await expect(page.getByLabel('Tu código de recuperación')).toBeFocused()
})

test('a player from before the welcome screen never sees it (FR-001)', async ({ page }) => {
  await page.goto('./')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ntwic.v1.device'))).toBeTruthy()
  await page.evaluate(() => localStorage.removeItem('ntwic.v1.welcome'))
  await page.reload()
  await expect(start(page)).toBeVisible()
})

for (const when of ['when the game opens', 'while it is open'] as const) {
  test(`a player the server no longer has is welcomed as new, ${when} (FR-009)`, async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: 'Jugar sin apodo' }).click()
    await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./)
    await page.evaluate(() => localStorage.setItem('ntwic.v1.device', 'no-longer-there'))
    if (when === 'when the game opens') await page.reload()
    else await playButton(page).click()
    await expect(welcome(page)).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('ntwic.v1.device'))).not.toBe('no-longer-there')
    await page.getByRole('button', { name: 'Jugar sin apodo' }).click()
    await playButton(page).click()
    await expect(page.getByTestId('question')).toBeVisible()
  })
}

test('skipping while a nickname waits for the connection leaves the player without one', async ({ page }) => {
  await page.route('**/v1/**', (route) => route.abort())
  await page.goto('./')
  await page.getByLabel('Tu apodo').fill('Sin red')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Se perdió la conexión')).toBeVisible()
  await page.getByRole('button', { name: 'Jugar sin apodo' }).click()
  await expect(start(page)).toBeVisible()
  await page.unroute('**/v1/**')
  await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./, { timeout: 20_000 })
  await menu(page, 'Tabla').click()
  await expect(page.getByTestId('nickname-heading')).toHaveText('Entrar a la tabla')
})

test('an invite opens first; turning it down leads to the welcome (FR-008)', async ({ page }) => {
  await page.goto('./#g=CDFHJKMN')
  await expect(page.getByTestId('invite')).toBeVisible()
  await page.getByRole('button', { name: 'Ahora no' }).click()
  await expect(welcome(page)).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`readable and in place, ${colorScheme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme })
    for (const [lang, name] of [['Español', nameFor(`Lupe${colorScheme[0]}`, info.project.name)], ['English', '']] as const) {
      await page.setViewportSize({ width: 360, height: 740 })
      if (lang === 'Español') await page.goto('./')
      else {
        await page.evaluate(() => localStorage.setItem('ntwic.v1.welcome', '0'))
        await page.evaluate(() => localStorage.removeItem('ntwic.v1.device'))
        await page.reload()
      }
      await page.getByLabel(lang, { exact: true }).check()
      const check = async (where: string) => {
        expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id), where).toEqual([])
        await page.screenshot({ path: info.outputPath(`${where}-${lang}.png`) })
        await page.setViewportSize({ width: 320, height: 740 })
        await page.evaluate(() => document.documentElement.style.setProperty('--marquee', 'Verdana'))
        expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(320)
        await page.evaluate(() => document.documentElement.style.removeProperty('--marquee'))
        await page.setViewportSize({ width: 360, height: 740 })
      }
      await expect(welcome(page)).toBeVisible()
      await check('welcome')
      if (!name) continue
      await page.getByLabel('Tu apodo').fill(name)
      await page.getByRole('button', { name: 'Entrar' }).click()
      await expect(page.getByTestId('joined')).toBeVisible()
      await expect(page.getByTestId('daily')).toHaveAttribute('data-status', /./)
      await check('joined')
    }
  })
}
