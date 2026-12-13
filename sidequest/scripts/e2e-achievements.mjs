// Achievements in demo mode: unlocked from real progress once, shown with progress, titles can be worn.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/e2e-achievements.mjs [url]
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
await ctx.route(/openfreemap|nominatim|tile\.openstreetmap|overpass/, (r) => r.abort())
const P = await ctx.newPage()
P.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
const db = () => P.evaluate(() => JSON.parse(localStorage.getItem('sq-demo-db-v1')))
const meId = () => P.evaluate(() => sessionStorage.getItem('sq-demo-player') ?? localStorage.getItem('sq-demo-player'))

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
  await P.getByRole('button', { name: 'Abenteuer' }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: /Weiter zur ersten Mission/ }).click()
  for (const t of ['Charakter erstellt', 'Interessen gewählt', 'Bereit für die offene Welt']) await P.getByRole('button', { name: t }).click()
  await P.getByRole('button', { name: 'Mission abschließen' }).click()
  const layer = P.getByRole('dialog', { name: 'Mission Complete' })
  await layer.waitFor()
  await P.waitForTimeout(3200)
  for (let i = 0; i < 4 && (await layer.count()); i++) { await layer.click({ position: { x: 195, y: 780 } }); await P.waitForTimeout(700) }

  const me = await meId()
  let d = await db()
  assert((d.achievements[me] ?? []).some((a) => a.id === 'first-job'), 'first mission unlocks Erster Job')
  assert(d.tx.filter((t) => t.userId === me && t.sourceType === 'achievement' && t.reason === 'Erfolg: Erster Job').length === 1, 'reward booked once')
  assert(d.notifications.some((n) => n.userId === me && n.type === 'achievement'), 'achievement notification')
  ok('Erste Mission schaltet „Erster Job“ frei – Belohnung einmal gebucht')

  await P.goto(URL_ + '#/player')
  await P.getByRole('heading', { name: 'Erfolge' }).or(P.getByText('Alle ansehen')).first().waitFor()
  await P.getByText('Alle ansehen').scrollIntoViewIfNeeded()
  await P.screenshot({ path: OUT + 'achievements-00-player.png' })
  await P.getByRole('button', { name: 'Alle Erfolge ansehen' }).click()
  await P.getByRole('heading', { name: 'Erfolge' }).waitFor()
  assert(await P.locator('[data-achievement="first-job"][data-done="true"]').count() === 1, 'first-job shown as done')
  assert(await P.locator('[data-achievement="hustler"][data-done="false"]').count() === 1, 'hustler shown open with progress')
  await P.screenshot({ path: OUT + 'achievements-01-list.png' })
  ok('Erfolge-Seite zeigt Geschafftes und Fortschritt')

  // setup: pretend 9 more missions were done earlier, then a real action re-checks (like the server trigger)
  await P.evaluate((id) => {
    const d = JSON.parse(localStorage.getItem('sq-demo-db-v1'))
    d.profiles[id].missionsCompleted = 10
    localStorage.setItem('sq-demo-db-v1', JSON.stringify(d))
  }, me)
  await P.goto(URL_ + '#/world')
  await P.waitForTimeout(800)
  await P.evaluate(() => window.dispatchEvent(new Event('focus')))
  await P.goto(URL_ + '#/settings')
  await P.getByRole('heading', { name: 'Einstellungen' }).waitFor()
  await P.getByRole('switch', { name: 'Erfolge', exact: true }).waitFor()
  // any write runs the check: toggle a setting twice
  const t = P.getByRole('switch', { name: 'Erfolge', exact: true })
  await t.click(); await P.waitForTimeout(300); await t.click(); await P.waitForTimeout(300)
  d = await db()
  assert((d.achievements[me] ?? []).some((a) => a.id === 'hustler'), '10 missions → Macher')
  ok('Benachrichtigung „Erfolge“ einstellbar, Macher freigeschaltet')

  await P.goto(URL_ + '#/erfolge')
  await P.getByRole('radio', { name: /Macher/ }).click()
  await P.waitForTimeout(500)
  d = await db()
  assert(d.profiles[me].title === 'hustler', 'title saved')
  await P.goto(URL_ + '#/player')
  await P.getByRole('button', { name: /Macher/ }).first().waitFor()
  await P.screenshot({ path: OUT + 'achievements-02-title.png' })
  ok('Titel „Macher“ angelegt und unter dem Namen sichtbar')

  assert(errors.length === 0, errors.join('\n'))
  console.log('✓ achievements flow passed')
} catch (e) {
  await P.screenshot({ path: OUT + 'achievements-fail.png' }).catch(() => {})
  console.error(e.message, errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
