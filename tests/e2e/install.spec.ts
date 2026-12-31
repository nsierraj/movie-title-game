// Installing to the home screen (spec US5, FR-027; research R14). Real phones are checked by hand.
import { expect, test } from '@playwright/test'

const base = '/movie-title-game/'

/** Width and height from a PNG's header, and whether it has an alpha channel. */
function png(body: Buffer) {
  expect(body.subarray(1, 4).toString()).toBe('PNG')
  return { size: `${body.readUInt32BE(16)}x${body.readUInt32BE(20)}`, alpha: body[25] === 6 || body[25] === 4 }
}

test('the page links the manifest and the iPhone icon, and sets the theme color', async ({ page, request }) => {
  await page.goto('./')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', `${base}manifest.webmanifest`)
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#2a2036')
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Not Its Name')
  const icon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  const res = await request.get(icon!)
  expect(res.status()).toBe(200)
  // iOS paints transparent corners black, so this one has to be opaque.
  expect(png(await res.body())).toEqual({ size: '180x180', alpha: false })
})

test('the browser tab shows Palomitas: a drawing, and a picture for browsers that need one', async ({ page, request }) => {
  await page.goto('./')
  const tab = await page.locator('link[rel="icon"]').evaluateAll((all) => all.map((a) => [a.getAttribute('type'), a.getAttribute('href')]))
  expect(tab).toEqual([
    ['image/png', `${base}icons/favicon-48.png`],
    ['image/svg+xml', `${base}icons/favicon.svg`],
  ])
  const picture = await request.get(tab[0]![1]!)
  expect(png(await picture.body()).size).toBe('48x48')
  const drawing = await request.get(tab[1]![1]!)
  expect(drawing.status()).toBe(200)
  expect(drawing.headers()['content-type']).toContain('image/svg+xml')
})

test('the manifest opens the game full screen in portrait, with every icon at its declared size', async ({ request }) => {
  const res = await request.get(`${base}manifest.webmanifest`)
  expect(res.status()).toBe(200)
  const manifest = await res.json()
  expect(manifest).toMatchObject({
    name: "That's Not What It's Called",
    short_name: 'Not Its Name',
    display: 'standalone',
    orientation: 'portrait',
    start_url: base,
    scope: base,
  })
  const icons = manifest.icons as { src: string; sizes: string; type: string; purpose: string }[]
  expect(icons.map((i) => `${i.sizes} ${i.purpose}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable'])
  for (const icon of icons) {
    const got = await request.get(new URL(icon.src, res.url()).href)
    expect(got.status(), icon.src).toBe(200)
    expect(got.headers()['content-type']).toBe(icon.type)
    const { size, alpha } = png(await got.body())
    expect(size, icon.src).toBe(icon.sizes)
    if (icon.purpose === 'maskable') expect(alpha, icon.src).toBe(false)
  }
})
