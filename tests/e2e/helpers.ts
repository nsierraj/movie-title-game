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

/**
 * The round the local API deals for a seed on a fresh device: the Worker runs the same dealRound
 * over the same fixture catalog. Every test gets a new browser context, so a new device.
 * The seed reaches the API in the round's request body (`?seed=N` → App → POST /v1/rounds), and
 * the API honors it only because e2e:api sets TEST_SEED_ENABLED.
 */
export function expectedRound(seed: number, start: StartLanguage) {
  return dealRound(approved, config, {}, start, createRng(seed))
}

/** Display position of the right answer. The API shows choices in dealt order. */
export function correctIndex(q: { choices: { correct: boolean }[] }): number {
  return q.choices.findIndex((c) => c.correct)
}

export const label = {
  next: /^(Next movie|Siguiente película|See results|Ver resultados)$/,
}

/** The start screen's button for a mode, which starts it right away. */
export const playButton = (page: Page, mode: 'classic' | 'survival' = 'classic') =>
  page.getByTestId('start').getByRole('button', { name: mode === 'classic' ? /^(Classic|Clásico) / : /^(Survival|Supervivencia) / })

export type Section = 'Play' | 'Leaderboard' | 'Progress' | 'More' | 'Jugar' | 'Tabla' | 'Progreso' | 'Más'
export const menu = (page: Page, name: Section) => page.getByTestId('menu').getByRole('button', { name, exact: true })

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
  await playButton(page).click()
  await expect(page.getByTestId('question')).toBeVisible()
}

/** Go on from a reveal and wait until the server's next question or results replace it. */
export async function next(page: Page) {
  await page.getByTestId('next').click()
  await expect(page.getByTestId('reveal')).toHaveCount(0)
}

/** Answer the current question with choice `index`, then go on. */
export async function answerAndContinue(page: Page, index = 0) {
  await page.getByTestId('choice').nth(index).click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  await next(page)
}
