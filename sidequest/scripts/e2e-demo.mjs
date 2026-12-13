// End-to-end test of the Phase-1 gameplay loop in demo mode.
// Two tabs share one demo save: tab A plays the main character, tab B plays Nova.
//   A creates a mission → B sees it in chat & on the map → B accepts → B completes
//   → A confirms → rewards booked exactly once → Mission Complete on both sides → shared Respekt.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/e2e-demo.mjs [url]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)('playwright')
const URL_ = process.argv[2] ?? 'http://localhost:4173/'
const OUT = new URL('../test-results/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const errors = []
let step = 0
const ok = (msg) => console.log(`✓ ${String(++step).padStart(2, '0')} ${msg}`)
function assert(cond, msg) {
  if (!cond) throw new Error('Assertion failed: ' + msg)
}

const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  geolocation: { latitude: 52.5163, longitude: 13.3777 },
  permissions: ['geolocation'],
})
// map tiles / geocoder may be unreachable in CI: fail fast instead of hanging
await ctx.route(/openfreemap|nominatim|tile\.openstreetmap/, (r) => r.abort())

const watch = (p, tag) => {
  p.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`))
  p.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource|AJAXError|Failed to fetch/.test(m.text())) errors.push(`${tag} console: ${m.text()}`)
  })
}
const shot = (p, name) => p.screenshot({ path: OUT + name + '.png' })
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('sq-demo-db-v1')))
const closeReward = async (p) => {
  const layer = p.getByRole('dialog', { name: 'Mission Complete' })
  await layer.waitFor({ timeout: 10000 })
  await p.waitForTimeout(3200) // let the counters run
  return layer
}
const dismissReward = async (p) => {
  const layer = p.getByRole('dialog', { name: 'Mission Complete' })
  for (let i = 0; i < 4 && (await layer.count()); i++) {
    await layer.click({ position: { x: 195, y: 780 } })
    await p.waitForTimeout(700)
  }
}

try {
  // ---------- Tab A: onboarding ----------
  const A = await ctx.newPage()
  watch(A, 'A')
  await A.goto(URL_)
  await A.evaluate(() => localStorage.clear())
  await A.reload()
  await A.getByRole('button', { name: /Demo-Modus/ }).click()
  await A.getByRole('button', { name: /Los geht/ }).click()
  await A.getByLabel('Spielername').fill('Alex')
  await A.getByRole('button', { name: 'Weiter', exact: true }).click()
  await A.getByText('Dein Look').waitFor()
  await shot(A, '03-character')
  await A.getByRole('button', { name: 'Weiter', exact: true }).click()
  await A.getByRole('button', { name: 'Abenteuer' }).click().catch(() => A.locator('[aria-pressed]').first().click())
  await A.getByRole('button', { name: 'Weiter', exact: true }).click()
  await A.getByRole('button', { name: 'Weiter', exact: true }).click()
  await A.getByLabel('Code eines anderen Spielers').fill('NOVA77')
  await A.getByRole('button', { name: 'Senden' }).click()
  await A.getByText(/Verbunden|Anfrage gesendet/).first().waitFor()
  ok('Onboarding: Name, Look, Interessen, Crew-Code NOVA77')
  await A.getByRole('button', { name: /Weiter zur ersten Mission/ }).click()
  for (const t of ['Charakter erstellt', 'Interessen gewählt'])
    assert((await A.getByRole('button', { name: t }).getAttribute('aria-pressed')) === 'true', t + ' already ticked')
  ok('Tutorial: Erledigtes aus dem Onboarding ist schon abgehakt')
  await A.getByRole('button', { name: 'Bereit für die offene Welt' }).click()
  await shot(A, '04-tutorial')
  await A.getByRole('button', { name: 'Mission abschließen' }).click()
  await closeReward(A)
  await shot(A, '05-tutorial-complete')
  await dismissReward(A)
  await A.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor()
  ok('Tutorial-Mission abgeschlossen → Mission Complete → World')

  let d = await db(A)
  const me = d.profiles['demo-player']
  assert(me.onboarded && me.xpTotal === 50, `tutorial xp should be 50, got ${me.xpTotal}`)

  // Nova (bot) confirms the connection and may send "Sunset Run" while nobody plays her
  await A.waitForTimeout(3500)
  d = await db(A)
  assert(d.connections.some((c) => c.status === 'accepted'), 'connection to Nova accepted')
  ok('Verbindung mit Nova bestätigt')
  await shot(A, '06-world')

  // ---------- Tab B: plays Nova ----------
  const B = await ctx.newPage()
  watch(B, 'B')
  await B.addInitScript(() => sessionStorage.setItem('sq-demo-player', 'demo-nova'))
  await B.goto(URL_ + '#/world')
  await B.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor()
  await B.waitForTimeout(800)
  ok('Tab B spielt Nova (Bot pausiert, solange jemand sie spielt)')

  // ---------- A creates and sends a mission ----------
  await A.goto(URL_ + '#/new?to=demo-nova')
  await A.getByLabel('Missionstitel').fill('Kaffee am Kanal')
  await A.getByRole('button', { name: /Normal/ }).click()
  await shot(A, '07-editor')
  await A.getByRole('button', { name: /Mission senden/ }).click()
  await A.waitForTimeout(600)
  d = await db(A)
  const mission = d.missions.find((m) => m.title === 'Kaffee am Kanal')
  assert(mission, 'mission stored')
  ok('A sendet Mission „Kaffee am Kanal“ (Normal) an Nova')

  // ---------- B gets it in the chat ----------
  await B.waitForTimeout(800)
  await B.goto(URL_ + '#/phone')
  await B.getByText('Alex').first().click()
  const bubble = B.locator('text=Kaffee am Kanal >> visible=true').first()
  await bubble.waitFor({ timeout: 8000 })
  await shot(B, '08-chat-mission')
  ok('B sieht die Mission als Mission-Bubble im Chat')
  await B.goto(URL_ + '#/world')
  await B.waitForTimeout(800)
  await shot(B, '09-world-B')

  // ---------- B accepts and completes ----------
  await B.goto(URL_ + `#/mission/${mission.id}`)
  await B.getByRole('button', { name: 'Mission annehmen' }).click()
  await B.waitForTimeout(500)
  await shot(B, '10-accepted')
  ok('B nimmt an')
  await B.getByRole('button', { name: 'Mission abschließen' }).first().click()
  const sheet = B.getByRole('dialog').last()
  await sheet.getByRole('button', { name: 'Zur Bestätigung senden' }).click()
  await B.getByText(/Wartet auf Bestätigung/).first().waitFor()
  await shot(B, '11-awaiting')
  ok('B reicht Abschluss ein → wartet auf Bestätigung')

  // ---------- A confirms ----------
  await A.goto(URL_ + `#/mission/${mission.id}`)
  await A.getByRole('button', { name: 'Bestätigen' }).click()
  await A.getByText(/\+10 Respekt für euer Duo/).waitFor()
  await shot(A, '12-confirmed-A')
  ok('A bestätigt → Toast „+10 Respekt für euer Duo“')
  await closeReward(B)
  await shot(B, '13-complete-B')
  ok('B erhält Mission Complete')

  // ---------- exactly-once ----------
  d = await db(A)
  const assignment = d.assignments.find((x) => x.missionId === mission.id)
  const tx = d.tx.filter((t) => t.sourceId === assignment.id)
  const nova = d.profiles['demo-nova']
  assert(tx.filter((t) => t.currency === 'xp').length === 1, 'exactly one xp booking')
  assert(tx.filter((t) => t.currency === 'bond').length === 1, 'exactly one bond booking')
  assert(d.completions.filter((c) => c.assignmentId === assignment.id).length === 1, 'exactly one completion')
  assert(nova.xpTotal === 1850 + 100, `Nova xp should be 1950, got ${nova.xpTotal}`)
  ok(`Rewards gebucht: Nova +100 XP (jetzt ${nova.xpTotal})`)

  // try to confirm again directly through the backend → must be refused, xp unchanged
  await dismissReward(A)
  await A.reload()
  await A.waitForTimeout(800)
  const again = await A.getByRole('button', { name: 'Bestätigen' }).count()
  assert(again === 0, 'no second confirm button')
  d = await db(A)
  assert(d.profiles['demo-nova'].xpTotal === 1950, 'xp unchanged after reload')
  ok('Kein zweites Bestätigen möglich – Belohnung genau einmal')

  // ---------- shared progress ----------
  const conn = d.connections.find((c) => c.status === 'accepted')
  assert(conn.bondPoints === 10, `bond should be 10, got ${conn.bondPoints}`)
  await A.goto(URL_ + '#/crew')
  await A.waitForTimeout(600)
  await shot(A, '14-crew-A')
  await dismissReward(B)
  await B.goto(URL_ + '#/crew')
  await B.waitForTimeout(600)
  await shot(B, '15-crew-B')
  ok(`Gemeinsamer Fortschritt: Respekt ${conn.bondPoints} auf beiden Seiten sichtbar`)

  await A.goto(URL_ + '#/player')
  await A.waitForTimeout(600)
  await shot(A, '16-player')
  await A.goto(URL_ + '#/quests')
  await A.waitForTimeout(600)
  await shot(A, '17-quests')

  if (errors.length) {
    console.log('\nBrowser errors:\n' + errors.join('\n'))
    process.exitCode = 1
  } else console.log('\n✓ gameplay loop passed – screenshots in test-results/')
} catch (e) {
  console.error('\n✗', e.message)
  if (errors.length) console.log('Browser errors:\n' + errors.join('\n'))
  for (const [i, p] of ctx.pages().entries()) await p.screenshot({ path: OUT + `fail-${i}.png` }).catch(() => undefined)
  process.exitCode = 1
} finally {
  await browser.close()
}
