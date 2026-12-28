// Losing the connection mid-answer (spec FR-021; research R10).
import { expect, test } from '@playwright/test'
import { startRound } from './helpers.ts'

test('an answer sent offline is kept, retried, and stored once', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'setOffline timing is checked on one engine')
  await startRound(page, 'en', 41)
  const title = await page.getByTestId('prompt-title').textContent()
  await context.setOffline(true)
  await page.getByTestId('choice').nth(1).click()
  await expect(page.getByTestId('net-banner')).toHaveText('Connection lost. Trying again…')
  // The question and the pick stay on screen while retrying.
  await expect(page.getByTestId('prompt-title')).toHaveText(title!)
  await expect(page.getByTestId('choice').nth(1)).toHaveAttribute('data-picked', 'true')
  await context.setOffline(false)
  await expect(page.getByTestId('reveal')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId('net-banner')).toHaveText('Connected again.')

  // The server holds exactly one answer: a session call shows the same reveal.
  const deviceId = await page.evaluate(() => localStorage.getItem('ntwic.v1.device'))
  const res = await page.request.post('http://localhost:8787/v1/session', {
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    data: JSON.stringify({ deviceId }),
  })
  const { current } = (await res.json()) as { current: { reveal?: { picked: number; idx: number } } }
  expect(current.reveal).toMatchObject({ picked: 1, idx: 0 })
})
