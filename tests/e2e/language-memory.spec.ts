import { expect, test, type Page } from '@playwright/test'
import { en } from '../../src/i18n/en.ts'
import { es } from '../../src/i18n/es.ts'
import { answerAndContinue, config, startRound } from './helpers.ts'

const total = config.classic.questionsPerRound

/** The picker labels each language in its own language, so they never change (FR-005). */
const pickerLabels = new Set<string>([en['start.english'], en['start.spanish']])

/** Interface strings of `from` that must vanish after switching. */
function foreignStrings(from: Record<string, string>, to: Record<string, string>): string[] {
  return Object.entries(from)
    .filter(([key, value]) => value !== to[key] && !pickerLabels.has(value) && !value.includes('{'))
    .map(([, value]) => value)
}

async function playToResults(page: Page) {
  for (let i = 0; i < total; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
}

test('a returning player lands in the language used last (US2 scenario 1)', async ({ page }) => {
  await startRound(page, 'es', 3)
  await playToResults(page)
  await page.reload()
  await expect(page.getByTestId('start')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-MX')
  const spanish = page.getByLabel('Español', { exact: true })
  await expect(spanish).toBeChecked()
  await expect(spanish).toBeFocused()
  // The daily's button starts with the same word, so wait for it and match Play exactly.
  await expect(page.getByRole('button', { name: 'Jugar el reto de hoy' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jugar', exact: true })).toBeVisible()
})

test('switching language on Start changes every string at once (US2 scenario 2)', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /About this game|Acerca del juego/ }).click()
  for (const [lang, from, to, tag] of [
    ['Español', en, es, 'es-MX'],
    ['English', es, en, 'en-US'],
  ] as const) {
    await page.getByLabel(lang, { exact: true }).check()
    await expect(page.locator('html')).toHaveAttribute('lang', tag)
    const text = await page.getByTestId('start').innerText()
    for (const s of foreignStrings(from, to)) expect(text, `"${s}" left over after switching to ${lang}`).not.toContain(s)
    await expect(page).toHaveTitle(to['app.title'])
  }
})

test('Change mode or language on Results returns to Start with the current language preselected (US2 scenario 3)', async ({ page }) => {
  await startRound(page, 'es', 4)
  await playToResults(page)
  await page.getByRole('button', { name: 'Cambiar modo o idioma' }).click()
  await expect(page.getByTestId('start')).toBeVisible()
  await expect(page.getByLabel('Español', { exact: true })).toBeChecked()
})

test('Spanish comes first, and each language has its own game title', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.language-option')).toHaveText(['Español', 'English'])
  await expect(page.getByRole('heading', { level: 1 })).toContainText('¿Así le pusieron?')
  await expect(page).toHaveTitle('¿Así le pusieron?')
  await page.getByLabel('English', { exact: true }).check()
  await expect(page.getByRole('heading', { level: 1 })).toContainText("That's Not What It's Called")
})

test('a first visit is in Spanish, with Spanish preselected, even in an English browser', async ({ page }) => {
  await page.goto('./')
  expect(await page.evaluate(() => navigator.language)).toMatch(/^en/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-MX')
  await expect(page.getByLabel('Español', { exact: true })).toBeChecked()
  await expect(page.getByLabel('Español', { exact: true })).toBeFocused()
  await page.getByRole('button', { name: es['start.play'], exact: true }).click()
  await expect(page.getByTestId('prompt-title')).toHaveAttribute('lang', 'es-MX')
})

test('a player who chose English gets English on the next visit', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('English', { exact: true }).check()
  await page.reload()
  await expect(page.getByLabel('English', { exact: true })).toBeChecked()
  await expect(page.getByRole('button', { name: en['start.play'], exact: true })).toBeVisible()
})
