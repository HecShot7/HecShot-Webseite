// Renders public/icons/icon.svg into the PNG sizes the manifest needs.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
import { readFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8')
const out = (f) => new URL(`../public/icons/${f}`, import.meta.url).pathname
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [file, size, pad] of [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['icon-maskable-512.png', 512, 0.12],
  ['apple-touch-icon.png', 180, 0],
]) {
  await page.setViewportSize({ width: size, height: size })
  const inner = Math.round(size * (1 - pad * 2))
  await page.setContent(
    `<body style="margin:0;background:#13121A;display:grid;place-items:center;width:${size}px;height:${size}px">
      <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg', '<svg width="100%" height="100%"')}</div></body>`,
  )
  await page.screenshot({ path: out(file), omitBackground: false })
  console.log('✓', file)
}
// monochrome status-bar badge for push notifications (Android draws only the alpha channel)
const badge = readFileSync(new URL('../public/icons/badge.svg', import.meta.url), 'utf8')
await page.setViewportSize({ width: 96, height: 96 })
await page.setContent(`<body style="margin:0;background:transparent">${badge.replace('<svg', '<svg width="96" height="96"')}</body>`)
await page.screenshot({ path: out('badge-96.png'), omitBackground: true })
console.log('✓ badge-96.png')
await browser.close()
