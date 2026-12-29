// The daily challenge in the browser (specs/003-daily-challenge). `?now=` sets the local server's
// date; each test has its own month, so no test sees a challenge another one made.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answerAndContinue, chooseLanguage, label } from './helpers.ts'

const noViolations = async (page: Page, where: string) =>
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.help}`), where).toEqual([])
const card = (page: Page) => page.getByTestId('daily')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function open(page: Page, now: string, status: string) {
  await page.goto(`./?now=${now}`)
  await expect(card(page)).toHaveAttribute('data-status', status)
}
async function startDaily(page: Page, now: string) {
  await open(page, now, 'available')
  await chooseLanguage(page, 'en')
  await button(page, "Play today's challenge").click()
  await expect(page.getByTestId('question')).toBeVisible()
}
async function finishDaily(page: Page, from = 0) {
  for (let i = from; i < 5; i++) await answerAndContinue(page, 0)
  await expect(page.getByTestId('results')).toBeVisible()
}
/** Stand in for the device's share sheet and clipboard, and record what reaches them. */
async function fakeSharing(page: Page, share: 'works' | 'cancelled' | 'missing', clipboard: 'works' | 'blocked') {
  await page.addInitScript(
    ([share, clipboard]) => {
      const w = window as any
      w.sent = []
      const sheet = async ({ text }: { text: string }) => {
        if (share === 'cancelled') throw new DOMException('closed', 'AbortError')
        w.sent.push(['share', text])
      }
      const writeText = async (text: string) => {
        if (clipboard === 'blocked') throw new DOMException('no', 'NotAllowedError')
        w.sent.push(['copy', text])
      }
      Object.defineProperty(navigator, 'share', { configurable: true, value: share === 'missing' ? undefined : sheet })
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    },
    [share, clipboard] as const,
  )
}
const sent = (page: Page) => page.evaluate(() => (window as any).sent as [string, string][])

test('play, reload, pause for a Classic round, go on and finish; then no second try', async ({ page }) => {
  const now = '2029-01-10T17:00:00Z'
  await startDaily(page, now)
  await expect(page.getByTestId('progress')).toHaveText('Movie 1 of 5')
  await noViolations(page, 'daily question')
  await answerAndContinue(page, 0)
  const title = await page.getByTestId('prompt-title').textContent()

  await page.reload()
  await expect(page.getByTestId('prompt-title')).toHaveText(title!)
  await button(page, 'Pause').click()
  await expect(card(page)).toHaveAttribute('data-status', 'in-progress')
  await noViolations(page, 'card in progress')

  await page.getByRole('button', { name: label.play }).click()
  await expect(page.getByTestId('progress')).toHaveText('Movie 1 of 10')
  await expect(button(page, 'Pause')).toHaveCount(0)
  for (let i = 0; i < 10; i++) await answerAndContinue(page, 0)
  await button(page, 'Change mode or language').click()

  // The interface goes back to the language the daily was started in.
  await chooseLanguage(page, 'es')
  await button(page, 'Seguir con el reto de hoy').click()
  await expect(page.getByTestId('prompt-title')).toHaveText(title!)
  await expect(page.getByTestId('progress')).toHaveText('Movie 2 of 5')
  await finishDaily(page, 1)

  await expect(page.getByTestId('marks')).toHaveText(/^[✅❌]{5}$/u)
  await expect(page.getByTestId('marks')).toHaveAttribute('aria-label', /^Your answers: (right|wrong)(, (right|wrong)){4}$/)
  await expect(page.getByTestId('results-streak')).toHaveText('Streak: 1 day')
  await expect(page.getByTestId('results-best')).toHaveCount(0)
  await expect(button(page, 'Play again')).toHaveCount(0)
  await noViolations(page, 'daily results')

  await button(page, 'See your progress').click()
  await expect(page.getByTestId('progress-streak')).toHaveText('Streak: 1 day')
  await expect(page.getByTestId('badge-all-day-ticket')).toContainText('1 of 7')
  await button(page, 'Back').click()
  await button(page, 'Change mode or language').click()
  await expect(card(page)).toHaveAttribute('data-status', 'completed')
  await expect(page.getByTestId('daily-next')).toBeVisible()
  await chooseLanguage(page, 'es')
  await expect(card(page).getByRole('button')).toHaveText(['Compartir'])
  await noViolations(page, 'card completed')
})

test("yesterday's can be finished after midnight; a page left open gets the new day", async ({ page }) => {
  await startDaily(page, '2029-02-11T03:30:00Z') // 10:30 PM on the 10th
  await answerAndContinue(page, 0)
  await open(page, '2029-02-11T06:00:00Z', 'available')
  await expect(card(page)).toContainText("You didn't finish the Feb 10 challenge.")
  await noViolations(page, 'card with an unfinished daily')
  await button(page, 'Finish it').click()
  await expect(page.getByTestId('progress')).toHaveText('Movie 2 of 5')
  await finishDaily(page, 1)
  await button(page, 'Change mode or language').click()
  await expect(card(page)).toHaveAttribute('data-status', 'available')
  await expect(page.getByTestId('daily-streak')).toHaveText('Streak: 1 day Play today to keep it going.')
})

test('a question the server has closed goes back to the start screen instead of sticking', async ({ page }) => {
  await startDaily(page, '2029-03-10T17:00:00Z')
  // Two days pass while the question stays open.
  await page.route('http://localhost:8787/v1/**', async (route) => {
    const body = { ...JSON.parse(route.request().postData()!), now: '2029-03-12T17:00:00Z' }
    await route.continue({ postData: JSON.stringify(body) })
  })
  await page.getByTestId('choice').first().click()
  await expect(card(page)).toHaveAttribute('data-status', 'available')
})

test.describe('sharing', () => {
  const text = /^That's Not What It's Called · Apr 10, 2029\n[0-5]\/5 · \d+ points\n[✅❌]{5}\nhttp:\/\/localhost:4173\/movie-title-game\/$/u
  const now = '2029-04-10T17:00:00Z'

  test('opens the share sheet, from the results and later from the card', async ({ page }) => {
    await fakeSharing(page, 'works', 'works')
    await startDaily(page, now)
    await finishDaily(page)
    await button(page, 'Share').click()
    await expect.poll(() => sent(page)).toEqual([['share', expect.stringMatching(text)]])
    await expect(page.getByText('Copied.')).toHaveCount(0)
    const [[, first]] = await sent(page)
    await open(page, now, 'completed')
    await button(page, 'Share').click()
    await expect.poll(() => sent(page)).toEqual([['share', first]])
  })

  test('closing the share sheet does nothing', async ({ page }) => {
    await fakeSharing(page, 'cancelled', 'works')
    await startDaily(page, now)
    await finishDaily(page)
    await button(page, 'Share').click()
    await page.waitForTimeout(200)
    expect(await sent(page)).toEqual([])
    await expect(page.getByText('Copied.')).toHaveCount(0)
  })

  test('copies without a share sheet, and shows the text if copying is blocked', async ({ page }) => {
    await fakeSharing(page, 'missing', 'works')
    await startDaily(page, now)
    await finishDaily(page)
    await button(page, 'Share').click()
    await expect(page.getByRole('status').filter({ hasText: 'Copied. Paste it in your chat.' })).toBeVisible()
    expect(await sent(page)).toEqual([['copy', expect.stringMatching(text)]])

    await fakeSharing(page, 'missing', 'blocked')
    await open(page, now, 'completed')
    await button(page, 'Share').click()
    const box = page.getByLabel('Copy this text:')
    await expect(box).toBeFocused()
    await expect(box).toHaveValue(text)
    await noViolations(page, 'text to copy by hand')
  })
})

test('the whole daily works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard play is checked on desktop')
  await open(page, '2029-05-10T17:00:00Z', 'available')
  await button(page, 'Jugar el reto de hoy').focus()
  await page.keyboard.press('Enter')
  for (let i = 0; i < 5; i++) {
    await expect(page.getByTestId('prompt-title')).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('result-line')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('next')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('reveal')).toHaveCount(0)
  }
  await expect(page.getByTestId('score')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Compartir')).toBeFocused()
})
