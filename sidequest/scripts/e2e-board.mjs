// Mission board & hotspots in demo mode: board → start a ready-made mission → hotspots on the map → mission at a real place.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/e2e-board.mjs [url]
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, geolocation: { latitude: 52.5163, longitude: 13.3777 }, permissions: ['geolocation'] })
await ctx.route(/openfreemap|nominatim|tile\.openstreetmap|overpass/, (r) => r.abort())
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
  ok('Onboarding')

  await P.goto(URL_ + '#/quests')
  await P.getByRole('button', { name: 'Auftragsbrett' }).first().click()
  await P.getByText(/Aufträge warten/).waitFor()
  await shot('board-01')
  const count = Number((await P.getByText(/Aufträge warten/).textContent()).match(/\d+/)[0])
  assert(count >= 120, 'mindestens 120 Aufträge, sind ' + count)
  ok(`Auftragsbrett mit ${count} Aufträgen`)

  await P.getByLabel('Aufträge durchsuchen').fill('Treppen')
  await P.getByRole('button', { name: /Treppen-Boss/ }).click()
  await P.waitForTimeout(500)
  await shot('board-02-sheet')
  await P.getByRole('button', { name: /Selbst starten/ }).click()
  await P.waitForURL(/#\/mission\//)
  await P.waitForTimeout(800)
  await shot('board-02b-mission')
  let d = await db()
  const m1 = d.missions.find((m) => m.title === 'Treppen-Boss')
  assert(m1 && m1.completionMethod === 'value' && m1.valueTarget === 20, 'Mission mit Messwert angelegt')
  assert(d.assignments.some((a) => a.missionId === m1.id && a.status === 'accepted'), 'direkt angenommen')
  ok('Auftrag „Treppen-Boss“ selbst gestartet (Messwert 20 Stockwerke)')

  await P.goto(URL_ + '#/new?tpl=duo-sunset&self=1')
  await P.getByLabel('Missionstitel').waitFor()
  assert((await P.getByLabel('Missionstitel').inputValue()) === 'Sunset-Spot', 'Editor vorausgefüllt')
  ok('Editor übernimmt Vorlage')

  await P.goto(URL_ + '#/world')
  await P.getByRole('button', { name: 'Hotspots in der Nähe laden' }).click()
  await P.getByText('Demo-Orte in Berlin').waitFor()
  await P.waitForTimeout(1500)
  await shot('board-03-hotspots')
  ok('Hotspots geladen (Demo-Orte, weil OpenStreetMap hier blockiert ist)')

  await P.getByRole('button', { name: /Hotspots · / }).click()
  await P.waitForTimeout(600)
  await P.getByRole('button', { name: /^Aussichtspunkt: Kuppel des Reichstags/ }).evaluate((el) => el.click())
  await P.getByText('Aufträge für diesen Ort').waitFor({ timeout: 5000 })
  await shot('board-04-spot')
  await P.getByRole('button', { name: /Sunset-Spot/ }).click()
  await P.waitForTimeout(400)
  await P.getByRole('button', { name: /Selbst starten/ }).click()
  await P.waitForURL(/#\/mission\//)
  d = await db()
  const m2 = d.missions.find((m) => m.title === 'Sunset-Spot')
  assert(m2 && m2.completionMethod === 'gps' && m2.lat && m2.placeName, 'GPS-Mission am Hotspot')
  ok(`Auftrag am Hotspot „${m2.placeName}“ mit GPS-Check-in gestartet`)

  assert(!errors.length, 'Keine Fehler: ' + errors.join(' | '))
  console.log('\n✓ board flow passed')
} catch (e) {
  await shot('board-fail').catch(() => {})
  console.error(e.message, errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
