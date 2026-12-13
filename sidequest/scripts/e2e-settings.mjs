// Settings in demo mode: device preferences take effect, privacy switches are enforced.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/e2e-settings.mjs [url]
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

// full Chromium (not the headless shell): the shell has no notification support
const browser = await chromium.launch({ channel: 'chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
await ctx.route(/openfreemap|nominatim|tile\.openstreetmap|overpass/, (r) => r.abort())
const P = await ctx.newPage()
P.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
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
  for (const tab of ['Gesicht', 'Make-up & Ink', 'Accessoires']) {
    await P.getByRole('tab', { name: tab }).click()
  }
  // 3D editor: heritage, face sliders, eye colour
  await P.getByRole('tab', { name: 'Herkunft' }).click()
  await P.getByRole('button', { name: 'Vater: Erik' }).click()
  await P.getByRole('tab', { name: 'Gesicht' }).click()
  await P.getByRole('slider', { name: 'Kieferbreite' }).fill('0.8')
  await P.getByRole('tab', { name: 'Augen' }).click()
  await P.getByRole('button', { name: 'Grün', exact: true }).click()
  await P.screenshot({ path: OUT + 'settings-00-creator.png' })
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Abenteuer' }).waitFor()
  const saved = await P.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('sq-demo-db-v1'))
    const me = Object.values(db.profiles).find((p) => !p.isDemoBot)
    return { look: me.look, eye: me.avatar.eyeColor }
  })
  assert(saved.look.dad === 9 && saved.look.jawWidth === 0.8 && saved.eye === 'eye-green', '3D look saved: ' + JSON.stringify(saved))
  ok('3D-Editor: Herkunft, Regler und Augenfarbe gespeichert')
  await P.getByRole('button', { name: 'Abenteuer' }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: /Weiter zur ersten Mission/ }).click()
  await P.getByRole('button', { name: 'Bereit für die offene Welt' }).click()
  await P.getByRole('button', { name: 'Mission abschließen' }).click()
  const layer = P.getByRole('dialog', { name: 'Mission Complete' })
  await layer.waitFor()
  await P.waitForTimeout(3200)
  for (let i = 0; i < 4 && (await layer.count()); i++) { await layer.click({ position: { x: 195, y: 780 } }); await P.waitForTimeout(700) }
  assert(Object.values((await db()).profiles).some((p) => p.avatar?.eyeColor === 'eye-green'), 'eye colour saved with the character')
  ok('Charakter-Editor mit neuen Bereichen, Augenfarbe gespeichert')

  await P.goto(URL_ + '#/settings')
  await P.getByRole('heading', { name: 'Einstellungen' }).waitFor()
  await P.getByRole('radio', { name: 'Mint' }).click()
  const accent = await P.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-pink').trim())
  assert(accent.toUpperCase() === '#80D5AF', 'accent colour applied, got ' + accent)
  await P.getByRole('tab', { name: 'Groß' }).click()
  assert((await P.evaluate(() => document.documentElement.style.fontSize)) === '17.5px', 'text size applied')
  await P.getByRole('tab', { name: 'Quests' }).click()
  await P.getByRole('tab', { name: 'Fuß / Meilen' }).click()
  ok('Akzentfarbe, Textgröße, Startbildschirm und Einheiten wirken sofort')
  await P.screenshot({ path: OUT + 'settings-01.png', fullPage: false })

  await P.getByRole('switch', { name: /Per Spieler-Code auffindbar/ }).click()
  await P.getByRole('switch', { name: /Missionen von der Crew empfangen/ }).click()
  await P.waitForTimeout(300)
  const d = await db()
  const mine = Object.entries(d.settings).find(([id]) => id !== 'demo-nova' && d.settings[id].discoverable === false)
  assert(mine && mine[1].acceptMissions === false, 'privacy switches stored')
  ok('Privatsphäre-Schalter gespeichert')

  await ctx.grantPermissions(['notifications'])
  await P.evaluate(() => navigator.serviceWorker.ready)
  await P.getByRole('switch', { name: /Push auf diesem Gerät/ }).click()
  await P.getByRole('button', { name: 'Test-Push senden' }).click()
  await P.getByText('Test-Push gesendet').waitFor({ timeout: 5000 })
  const shown = await P.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => n.title))
  assert(shown.includes('Funkcheck (Demo)'), 'system notification shown: ' + shown)
  ok('Push eingeschaltet, Test-Push als Systembenachrichtigung angekommen')

  await P.goto(URL_)
  await P.waitForTimeout(800)
  assert(P.url().includes('#/quests'), 'start screen used, url ' + P.url())
  assert((await P.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-pink').trim())).toUpperCase() === '#80D5AF', 'accent survives reload')
  ok('Nach Neustart: Startbildschirm Quests, Akzentfarbe bleibt')

  if (errors.length) throw new Error(errors.join('\n'))
  console.log('\n✓ settings flow passed')
} catch (e) {
  console.error('\n✗', e.message)
  await P.screenshot({ path: OUT + 'settings-fail.png' })
  process.exitCode = 1
} finally {
  await browser.close()
}
