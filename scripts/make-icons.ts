// Draws the icons: Palomitas on marquee yellow (chosen by the owner on 2026-12-31). Run it by hand
// after changing the drawing, look at the results, and commit them.
// The home-screen icons use the game's own drawing. A browser tab is only 16 pixels wide, so its icon
// is a simpler one, below, with fewer and thicker parts.
// Usage: node scripts/make-icons.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { draw } from '../src/ui/palomitas-art.ts'

const out = resolve(import.meta.dirname, '../public/icons')
const INK = '#211a2c', PINK = '#d6006f', CREAM = '#fff3cf', SUN = '#ffc21a'

const TUB = 'M4.5 12H27.5L24.6 30H7.4Z'
const tab = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${SUN}"/><g transform="translate(1.6 .9) scale(.9)"><g fill="${CREAM}" stroke="${INK}" stroke-width="1.5"><circle cx="9" cy="10.5" r="4"/><circle cx="23" cy="10.5" r="4"/><circle cx="16" cy="7.2" r="4.9"/></g><path d="${TUB}" fill="#fff"/><path d="M4.5 12H9.1L10.8 30H7.4ZM27.5 12H22.9L21.2 30H24.6Z" fill="${PINK}"/><path d="${TUB}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><g fill="${INK}"><circle cx="12.7" cy="18.2" r="1.9"/><circle cx="19.3" cy="18.2" r="1.9"/><path d="M12.3 22.3h7.4q-.6 4.4-3.7 4.4t-3.7-4.4Z"/></g></g></svg>\n`

/** `scale` sizes Palomitas, whose middle is at 100, 128 in the drawing. */
const home = (scale: number, round: boolean) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><style>.halo { display: none }</style><rect width="512" height="512" rx="${round ? 112 : 0}" fill="${SUN}"/><g transform="translate(256 256) scale(${scale}) translate(-100 -128)">${draw('right', false)}</g></svg>`

/**
 * A maskable icon may be cropped to a circle 80% as wide, so its Palomitas is smaller. `clear` keeps
 * transparent corners; iOS and maskable icons need a full square.
 */
const icons = [
  { file: 'favicon-48.png', size: 48, svg: tab, clear: true },
  { file: 'icon-192.png', size: 192, svg: home(2.5, true), clear: true },
  { file: 'icon-512.png', size: 512, svg: home(2.5, true), clear: true },
  { file: 'icon-maskable-512.png', size: 512, svg: home(1.95, false), clear: false },
  { file: 'apple-touch-icon.png', size: 180, svg: home(2.4, false), clear: false },
]

mkdirSync(out, { recursive: true })
writeFileSync(resolve(out, 'favicon.svg'), tab)
const browser = await chromium.launch()
for (const { file, size, svg, clear } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body { margin: 0 } body > svg { display: block; width: ${size}px; height: ${size}px }</style>${svg}`)
  await page.screenshot({ path: resolve(out, file), omitBackground: clear })
  await page.close()
  console.log(`${size}x${size}  public/icons/${file}`)
}
await browser.close()
