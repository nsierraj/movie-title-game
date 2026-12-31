// Progress in private groups (specs/014-group-progress). Nicknames are unique in the whole database, so each attempt has its own.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test'
import { answerAndContinue, menu, openStart, playButton } from './helpers.ts'

const named = (info: TestInfo, name: string) => `${name} ${4 * info.repeatEachIndex + 2 * info.retry + (info.project.name === 'desktop-chromium' ? 0 : 1)}`
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const other = async (browser: Browser, info: TestInfo) => (await browser.newContext(info.project.use)).newPage()
const notice = (page: Page) => page.getByTestId('sharing-notice')

/** No violations in either look, nothing wider than the page, and a picture of each. */
async function check(page: Page, info: TestInfo, name: string) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), `${name}, ${colorScheme}`).toEqual([])
    await page.screenshot({ path: info.outputPath(`${name}-${colorScheme}.png`), fullPage: true })
  }
  await page.emulateMedia({ colorScheme: 'light' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(page.viewportSize()!.width)
}

async function create(page: Page, group: string, nickname: string): Promise<string> {
  await openStart(page)
  await menu(page, 'Tabla').click()
  await button(page, 'Crear un grupo').click()
  await expect(page.getByTestId('group-form')).toContainText('Las personas del grupo pueden ver tu nivel')
  await page.getByLabel('Nombre del grupo').fill(group)
  await page.getByLabel('Tu apodo').fill(nickname)
  await button(page, 'Crear grupo').click()
  await expect(heading(page, group)).toBeFocused()
  return (await page.getByTestId('group-code').textContent())!
}

async function join(page: Page, code: string, nickname: string) {
  await page.goto(`./#g=${code}`)
  await expect(page.getByTestId('group-form')).toContainText('Las personas del grupo pueden ver tu nivel')
  await page.getByLabel('Tu apodo').fill(nickname)
  await button(page, 'Unirme al grupo').click()
  await expect(page.getByTestId('board-screen')).toBeVisible()
}

test("a name opens that person's progress, from the members and from the group's board; hiding it works at once", async ({ page, browser }, info) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const [lupe, tono] = [named(info, 'Prima Lupe'), named(info, 'Primo Tono')]
  const code = await create(page, 'Familia', lupe)
  const second = await other(browser, info)
  await second.setViewportSize({ width: 320, height: 640 })
  await join(second, code, tono)
  await menu(second, 'Jugar').click()
  await expect(notice(second)).toBeEmpty() // the form already said it
  await playButton(second, 'survival').click()
  for (;;) {
    await answerAndContinue(second, 0)
    if (await second.getByTestId('results').isVisible()) break
  }

  await page.reload()
  await menu(page, 'Tabla').click()
  await button(page, 'Ver el grupo e invitar').click()
  await check(page, info, '1-group')
  await button(page, `Ver el progreso de ${tono}`).click()
  await expect(heading(page, tono)).toBeFocused()
  const member = page.getByTestId('member')
  await expect(member).toContainText('Nivel 1')
  await expect(member).toContainText('Récord en Clásico: Todavía no juega')
  await expect(member).toContainText(/Récord en Supervivencia: \d+/)
  await expect(member).toContainText('Racha: 0 días')
  await expect(member).toContainText(/Insignias: \d+ de 18/)
  await expect(member.getByTestId('badge-opening-night')).toBeVisible()
  await check(page, info, '2-member')
  await button(page, 'Regresar').click()
  await expect(heading(page, 'Familia')).toBeFocused()

  await menu(page, 'Tabla').click()
  await button(page, 'Supervivencia de la semana').click()
  await check(page, info, '3-board')
  await button(page, `Ver el progreso de ${tono}`).click()
  await expect(heading(page, tono)).toBeVisible()
  await button(page, 'Regresar').click()
  await expect(button(page, 'Supervivencia de la semana')).toHaveAttribute('aria-pressed', 'true')

  await menu(second, 'Más').click()
  const box = second.getByRole('checkbox', { name: 'Mostrar mi progreso a mis grupos' })
  await expect(box).toBeChecked()
  await check(second, info, '4-more')
  await box.uncheck()
  await second.reload()
  await menu(second, 'Más').click()
  await expect(box).not.toBeChecked()
  await button(page, `Ver el progreso de ${tono}`).click()
  await expect(page.getByTestId('member-private')).toHaveText(`${tono} prefiere no mostrar su progreso.`)
  await check(page, info, '5-hidden')
  await second.context().close()
})

test('a player from before gets the notice, and is seen only after answering it', async ({ page, browser }, info) => {
  const [ana, beto] = [named(info, 'Aviso A'), named(info, 'Aviso B')]
  const code = await create(page, 'De antes', ana)
  const second = await other(browser, info)
  await second.setViewportSize({ width: 320, height: 640 })
  // As a page from before the release: it says nothing, and doesn't tell the server that it did.
  await second.route('**/v1/groups/join', (route) => route.continue({ postData: route.request().postData()!.replace('"told":true', '"told":false') }))
  await join(second, code, beto)
  const look = async () => {
    await page.reload()
    await menu(page, 'Tabla').click()
    await button(page, 'Ver el grupo e invitar').click()
    await button(page, `Ver el progreso de ${beto}`).click()
    await expect(heading(page, beto)).toBeVisible()
  }
  await look()
  await expect(page.getByTestId('member-private')).toContainText('todavía no está disponible')

  await menu(second, 'Jugar').click()
  await expect(notice(second)).toContainText('Nuevo: tus grupos pueden ver tu progreso')
  await check(second, info, '6-notice')
  await button(second, 'Entendido').press('Enter')
  await expect(notice(second)).toBeEmpty()
  await expect(second.getByLabel('Español', { exact: true })).toBeFocused()
  await second.reload()
  await expect(second.getByTestId('daily')).toHaveAttribute('data-status', /./)
  await expect(notice(second)).toBeEmpty()
  await look()
  await expect(page.getByTestId('member')).toContainText('Insignias: 0 de 18')
  await second.context().close()
})
