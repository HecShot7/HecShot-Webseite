// Shop flow in demo mode: onboarding → shop → demo credits → buy → auto-equip → locked item stays locked.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/e2e-shop.mjs [url]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)('playwright')
const URL_ = process.argv[2] ?? 'http://localhost:4173/'
const OUT = new URL('../test-results/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const errors = []
let step = 0
const ok = (m) => console.log(`✓ ${String(++step).padStart(2, '0')} ${m}`)
const assert = (c, m) => { if (!c) throw new Error('Assertion failed: ' + m) }

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await ctx.route(/openfreemap|nominatim|tile\.openstreetmap/, (r) => r.abort())
const P = await ctx.newPage()
P.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
P.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource|AJAXError|Failed to fetch/.test(m.text())) errors.push(m.text()) })
const shot = (n) => P.screenshot({ path: OUT + n + '.png' })
const db = () => P.evaluate(() => JSON.parse(localStorage.getItem('sq-demo-db-v1')))

try {
  await P.goto(URL_)
  await P.evaluate(() => localStorage.clear())
  await P.reload()
  await P.getByRole('button', { name: /Demo-Modus/ }).click()
  await P.getByRole('button', { name: /Los geht/ }).click()
  await P.getByLabel('Spielername').fill('Alex')
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByText('Dein Look').waitFor()
  await P.getByRole('tab', { name: 'Haare' }).click().catch(() => {})
  await shot('shop-01-creator')
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Abenteuer' }).click().catch(() => P.locator('[aria-pressed]').first().click())
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: /Weiter zur ersten Mission/ }).click()
  for (const t of ['Charakter erstellt', 'Interessen gewählt', 'Bereit für die offene Welt']) await P.getByRole('button', { name: t }).click()
  await P.getByRole('button', { name: 'Mission abschließen' }).click()
  const layer = P.getByRole('dialog', { name: 'Mission Complete' })
  await layer.waitFor()
  await P.waitForTimeout(3200)
  for (let i = 0; i < 4 && (await layer.count()); i++) { await layer.click({ position: { x: 195, y: 780 } }); await P.waitForTimeout(700) }
  ok('Onboarding mit Charakter-Editor')

  await P.goto(URL_ + '#/shop')
  await P.getByText('Dein Style. Deine Credits.').waitFor()
  await P.getByRole('button', { name: /500 Credits · nur Demo/ }).click()
  await P.waitForTimeout(400)
  await shot('shop-02-home')
  ok('Shop geöffnet, Demo-Credits gutgeschrieben (klar als Demo markiert)')

  await P.goto(URL_ + '#/shop/barber?item=hair-afro')
  await P.getByRole('button', { name: /Kaufen · 150/ }).click()
  await P.getByRole('dialog').getByRole('button', { name: /Kaufen · 150/ }).click()
  await P.getByText('Gekauft').waitFor()
  await P.waitForTimeout(1600)
  await shot('shop-03-bought')
  const d = await db()
  const buyer = Object.keys(d.items).find((id) => d.items[id].includes('hair-afro'))
  assert(buyer, 'hair-afro im Besitz')
  const alex = d.profiles[buyer]
  assert(alex.avatar.hair === 'hair-afro', 'direkt angelegt, ist ' + alex.avatar.hair)
  ok('Afro gekauft und angelegt')

  await P.goto(URL_ + '#/shop/bling?item=head-crown')
  await P.waitForTimeout(500)
  assert(await P.getByText(/Level 30/).count(), 'Krone zeigt Level-Sperre')
  assert(!(await P.getByRole('button', { name: /Kaufen · 3/ }).count()), 'Krone nicht kaufbar')
  await shot('shop-04-locked')
  ok('Krone bleibt bis Level 30 gesperrt')

  await P.goto(URL_ + '#/shop/threads')
  await P.waitForTimeout(500)
  await shot('shop-05-threads')
  assert(!errors.length, 'Keine Fehler: ' + errors.join(' | '))
  console.log('\n✓ shop flow passed')
} catch (e) {
  await shot('shop-fail').catch(() => {})
  console.error(e.message, errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
