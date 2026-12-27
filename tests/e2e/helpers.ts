import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { parse } from 'yaml'
import { dealRound } from '../../src/game/deal.ts'
import { createRng } from '../../src/game/random.ts'
import type { GameConfig, MovieRecord, StartLanguage } from '../../src/game/types.ts'

const root = new URL('../../', import.meta.url)
export const fixture = parse(readFileSync(new URL('tests/fixtures/catalog.yaml', root), 'utf8')) as MovieRecord[]
export const config = parse(readFileSync(new URL('config/game.yaml', root), 'utf8')) as GameConfig
export const approved = fixture.filter((m) => m.status === 'approved')

/** The round the app deals for a seed on a fresh device (same code path as App). */
export function expectedRound(seed: number, start: StartLanguage) {
  return dealRound(approved, config, {}, start, createRng(seed))
}

export const label = {
  play: /^(Play|Jugar)$/,
  next: /^(Next movie|Siguiente película|See results|Ver resultados)$/,
}

export async function openStart(page: Page, seed?: number) {
  await page.goto(seed === undefined ? './' : `./?seed=${seed}`)
  await expect(page.getByTestId('start')).toBeVisible()
}

export async function chooseLanguage(page: Page, lang: StartLanguage) {
  await page.getByLabel(lang === 'en' ? 'English' : 'Español', { exact: true }).check()
}

export async function startRound(page: Page, lang: StartLanguage, seed?: number) {
  await openStart(page, seed)
  await chooseLanguage(page, lang)
  await page.getByRole('button', { name: label.play }).click()
  await expect(page.getByTestId('question')).toBeVisible()
}

/** Answer the current question with choice `index`, then go on. */
export async function answerAndContinue(page: Page, index = 0) {
  await page.getByTestId('choice').nth(index).click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  await page.getByTestId('next').click()
}
