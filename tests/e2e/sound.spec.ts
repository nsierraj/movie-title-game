// Sound (specs/008-sound). A stand-in for the browser's audio records every note that starts.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { SOUNDS, type SoundName } from '../../src/audio/sound.ts'
import { answerAndContinue, correctIndex, expectedRound, menu, next, openStart, startRound } from './helpers.ts'

type Recorder = { contexts: number; notes: number[] }

const button = (page: Page) => page.getByRole('button', { name: /^(Sound|Sonido)$/ })
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Recorder }).heard)
/** Each note comes with its overtone. */
const tones = (...names: SoundName[]) => names.flatMap((name) => SOUNDS[name].flatMap(([hz]) => [hz, hz * 2]))
const expectHeard = (page: Page, ...names: SoundName[]) => expect.poll(async () => (await heard(page)).notes).toEqual(tones(...names))
const noViolations = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const heard = { contexts: 0, notes: [] as number[] }
    const connect = (to: unknown) => to
    const nothing = () => {}
    class FakeAudioContext {
      state = 'running'
      currentTime = 0
      destination = {}
      constructor() {
        heard.contexts++
      }
      createGain = () => ({
        gain: { value: 0, setValueAtTime: nothing, linearRampToValueAtTime: nothing, exponentialRampToValueAtTime: nothing, setTargetAtTime: nothing },
        connect,
      })
      createOscillator = () => {
        const tone = { frequency: { value: 0 }, connect, start: () => heard.notes.push(tone.frequency.value), stop: nothing }
        return tone
      }
    }
    Object.assign(window, { heard, AudioContext: FakeAudioContext })
  })
})

test('a round is silent until sound is turned on', async ({ page }) => {
  await startRound(page, 'es', 5)
  await expect(button(page)).toHaveAttribute('aria-pressed', 'false')
  for (const q of expectedRound(5, 'es')) await answerAndContinue(page, correctIndex(q))
  await expect(page.getByTestId('results')).toBeVisible()
  expect(await heard(page)).toEqual({ contexts: 0, notes: [] })
})

test('each moment sounds once, a reload repeats nothing, and mute works mid-round', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const round = expectedRound(21, 'en')
  const pick = (i: number, right: boolean) => (correctIndex(round[i]) + (right ? 0 : 1)) % 4
  await openStart(page)
  await menu(page, 'Más').click()
  await noViolations(page)
  await button(page).focus()
  await page.keyboard.press('Enter')
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true')
  await expectHeard(page, 'right') // the sample
  await noViolations(page)

  await startRound(page, 'en', 21) // loads the page again: the setting is remembered
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true')
  await noViolations(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  const status = (await page.getByTestId('hud-score').boundingBox())!
  const icon = (await button(page).boundingBox())!
  expect(status.x + status.width).toBeLessThanOrEqual(icon.x)

  await answerAndContinue(page, pick(0, true))
  await page.getByTestId('choice').nth(pick(1, false)).click()
  await expect(page.getByTestId('reveal')).toBeVisible()
  await expectHeard(page, 'right', 'wrong')

  await page.reload()
  await expect(page.getByTestId('reveal')).toBeVisible()
  await expectHeard(page)
  await next(page)
  await button(page).click()
  await answerAndContinue(page, pick(2, true))
  await expectHeard(page)
  await button(page).click() // on again, with its sample
  for (let i = 3; i < round.length; i++) await answerAndContinue(page, pick(i, true))
  await expect(page.getByTestId('results-new-badge').first()).toBeVisible()
  await expectHeard(page, 'right', ...round.slice(3).map(() => 'right' as const), 'reward')
  await noViolations(page)
  await page.reload()
  await expect(page.getByTestId('start')).toBeVisible()
  await expectHeard(page)
})

test('a round without a new badge or level ends with the plain sound', async ({ page }) => {
  await openStart(page)
  await menu(page, 'Más').click()
  await button(page).click()
  // The server's results, without the first round's badge and level.
  await page.route('**/v1/rounds/next', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    if (body.results) Object.assign(body.results, { newBadges: [], levelUp: false })
    await route.fulfill({ response, json: body })
  })
  await startRound(page, 'en', 21)
  const round = expectedRound(21, 'en')
  for (const q of round) await answerAndContinue(page, (correctIndex(q) + 1) % 4)
  await expect(page.getByTestId('results')).toBeVisible()
  await expectHeard(page, ...round.map(() => 'wrong' as const), 'finish')
})

test('turning sound on says how to hear it, only on an iPhone', async ({ page }, info) => {
  const hint = page.getByTestId('sound-hint')
  const iphone = info.project.name === 'mobile-webkit'
  await page.setViewportSize({ width: 320, height: 640 })
  await openStart(page)
  await menu(page, 'Más').click()
  await expect(hint).toBeEmpty()
  await button(page).click()
  await expect(hint).toHaveText(iphone ? '¿No se oye? Quita el modo silencio.' : '')
  await noViolations(page)
  await button(page).click()
  await expect(hint).toBeEmpty()
  await startRound(page, 'en', 5)
  await button(page).click()
  await expect(hint).toHaveText(iphone ? 'No sound? Turn off silent mode.' : '')
  await noViolations(page)
  await answerAndContinue(page, 0)
  await expect(hint).toBeEmpty()
})

test('a browser without audio plays on', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { AudioContext: undefined }))
  await openStart(page)
  await menu(page, 'Más').click()
  await button(page).click()
  await startRound(page, 'es', 5)
  await answerAndContinue(page, 0)
  await expect(page.getByTestId('progress')).toContainText('2')
})
