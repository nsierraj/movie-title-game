// Dark mode (specs/013-dark-language).
import { expect, test, type Page } from '@playwright/test'
import { menu, openStart } from './helpers.ts'

const LIGHT = 'rgb(245, 243, 247)'
const DARK = 'rgb(23, 18, 31)'
const expectPage = (page: Page, color: string) => expect(page.locator('html')).toHaveCSS('background-color', color)
const option = (page: Page, name: string) => page.getByRole('group', { name: 'Apariencia' }).getByRole('radio', { name })

test('the game follows the device, also while it is open (FR-001)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await openStart(page)
  await expectPage(page, DARK)
  await page.emulateMedia({ colorScheme: 'light' })
  await expectPage(page, LIGHT)
})

test('a choice in More beats the device and survives a reload, until Automatic (FR-002, FR-003)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await openStart(page)
  await menu(page, 'Más').click()
  await expect(option(page, 'Automático')).toBeChecked()
  await page.setViewportSize({ width: 320, height: 640 })
  const spilling = await page.locator('.theme-options, .theme-option').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth).length)
  expect(spilling, 'words wider than their box').toBe(0)
  await option(page, 'Oscuro').check()
  await expectPage(page, DARK)
  await page.reload()
  await expectPage(page, DARK)
  await page.emulateMedia({ colorScheme: 'dark' })
  await menu(page, 'Más').click()
  await expect(option(page, 'Oscuro')).toBeChecked()
  await option(page, 'Claro').check()
  await expectPage(page, LIGHT)
  await option(page, 'Claro').press('ArrowLeft')
  await expect(option(page, 'Automático')).toBeChecked()
  await expectPage(page, DARK)
})

test("a dark page needs none of the game's code, so nothing flashes (SC-002)", async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort())
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('./')
  await expectPage(page, DARK)
})
