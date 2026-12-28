// Draws the home-screen icons from the "¿?" mark in index.html (research R14). Run it by hand after
// changing the mark, look at the PNGs, and commit them: the font comes from this computer.
// Usage: node scripts/make-icons.ts
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const out = resolve(import.meta.dirname, '../public/icons')

/**
 * `scale` sizes the mark. A maskable icon may be cropped to a circle 80% as wide, so its mark is
 * smaller. `round` keeps transparent corners; iOS and maskable icons need a full square.
 */
const icons = [
  { file: 'icon-192.png', size: 192, scale: 1, round: true },
  { file: 'icon-512.png', size: 512, scale: 1, round: true },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.8, round: false },
  { file: 'apple-touch-icon.png', size: 180, scale: 1, round: false },
]

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
for (const { file, size, scale, round } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
      <rect width="32" height="32" rx="${round ? 7 : 0}" fill="#2a2036"/>
      <text x="16" y="23" transform="translate(16 16) scale(${scale}) translate(-16 -16)"
        font-family="Arial Narrow,Arial,sans-serif" font-weight="700" font-size="19" text-anchor="middle" fill="#ff8cc6">¿?</text>
    </svg>`)
  await page.screenshot({ path: resolve(out, file), omitBackground: round })
  await page.close()
  console.log(`${size}x${size}  public/icons/${file}`)
}
await browser.close()
