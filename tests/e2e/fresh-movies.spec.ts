import { expect, test, type Page } from '@playwright/test'
import { approved, config, next, startRound } from './helpers.ts'

const total = config.classic.questionsPerRound
const idByOriginal = new Map(approved.map((m) => [m.titles.original, m.id]))

async function playRound(page: Page): Promise<string[]> {
  const ids: string[] = []
  for (let i = 0; i < total; i++) {
    const title = await page.getByTestId('prompt-title').innerText()
    ids.push(idByOriginal.get(title)!)
    await page.getByTestId('choice').first().click()
    await next(page)
  }
  await expect(page.getByTestId('results')).toBeVisible()
  return ids
}

test('round 2 shows every movie round 1 left unseen (US4)', async ({ page }) => {
  // Freshness is per device on the server now. The fixture has 15 approved movies (6/5/4), so
  // round 2 can only partly avoid repeats:
  // it must use all 5 unseen movies and repeat only where a difficulty ran out.
  await startRound(page, 'en', 12)
  const round1 = await playRound(page)
  expect(new Set(round1).size).toBe(total)

  await page.getByRole('button', { name: 'Play again' }).click()
  const round2 = await playRound(page)
  const unseen = approved.map((m) => m.id).filter((id) => !round1.includes(id))
  for (const id of unseen) expect(round2, `${id} was unseen but not dealt`).toContain(id)
  expect(round2.filter((id) => round1.includes(id))).toHaveLength(total - unseen.length)
})

test('the browser no longer keeps the seen map; step 1 leftovers are deleted (step 2)', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('ntwic.v1.seen', '{"home-alone-1990":"2027-01-03T19:22:05Z"}')
      sessionStorage.setItem('seeded', '1')
    }
  })
  await startRound(page, 'en', 13)
  await page.getByTestId('choice').first().click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('ntwic.v1.seen'))).toBeNull()
})
