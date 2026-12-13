// Story campaign + territory in demo mode: Act 1 only closes with real progress
// (a mission, a GPS check-in, a crew member), is rewarded once, and the check-in
// uncovers a block of the player's territory.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/e2e-story.mjs [url]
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
P.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|Failed to load resource|AJAXError|Failed to fetch/.test(m.text()) && errors.push('console: ' + m.text()))
const shot = (n) => P.screenshot({ path: OUT + n + '.png' })
const db = () => P.evaluate(() => JSON.parse(localStorage.getItem('sq-demo-db-v1')))
const dismissReward = async () => {
  const layer = P.getByRole('dialog', { name: 'Mission Complete' })
  await layer.waitFor({ timeout: 10000 })
  await P.waitForTimeout(3200)
  for (let i = 0; i < 4 && (await layer.count()); i++) {
    await layer.click({ position: { x: 195, y: 780 } })
    await P.waitForTimeout(700)
  }
}

try {
  await P.goto(URL_)
  await P.evaluate(() => localStorage.clear())
  await P.reload()
  await P.getByRole('button', { name: /Demo-Modus/ }).click()
  await P.getByRole('button', { name: /Los geht/ }).click()
  await P.getByLabel('Spielername').fill('Sam')
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByText('Dein Look').waitFor()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Abenteuer' }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByRole('button', { name: 'Weiter', exact: true }).click()
  await P.getByLabel('Code eines anderen Spielers').fill('NOVA77')
  await P.getByRole('button', { name: 'Senden' }).click()
  await P.getByText(/Verbunden|Anfrage gesendet/).first().waitFor()
  await P.getByRole('button', { name: /Weiter zur ersten Mission/ }).click()
  await P.getByRole('button', { name: 'Bereit für die offene Welt' }).click()
  await P.getByRole('button', { name: 'Mission abschließen' }).click()
  await dismissReward()
  await P.waitForTimeout(3500) // Nova accepts the crew request
  ok('Onboarding + Tutorial-Mission, Nova in der Crew')

  // story pill on the map → act 1 with 2 of 3 goals
  const pill = P.getByRole('button', { name: /^Story: Akt 1/ })
  await pill.waitFor()
  assert(/2 von 3/.test(await pill.getAttribute('aria-label')), 'pill shows 2/3: ' + (await pill.getAttribute('aria-label')))
  await pill.click()
  await P.getByRole('heading', { name: 'Ankunft' }).waitFor()
  assert(await P.getByRole('button', { name: 'Noch nicht bereit' }).isDisabled(), 'act cannot be closed yet')
  await shot('story-01-act1')
  ok('Story: Akt 1 „Ankunft“ – Mission und Crew erledigt, GPS-Check-in fehlt noch')

  // the missing goal: a GPS check-in at a hotspot
  await P.getByRole('button', { name: 'Zur Karte' }).click()
  await P.getByRole('button', { name: 'Hotspots in der Nähe laden' }).click()
  await P.getByText('Demo-Orte in Berlin').waitFor()
  await P.getByRole('button', { name: /Hotspots · / }).click()
  await P.waitForTimeout(600)
  await P.getByRole('button', { name: /^Aussichtspunkt: Kuppel des Reichstags/ }).evaluate((el) => el.click())
  await P.getByText('Aufträge für diesen Ort').waitFor({ timeout: 5000 })
  await P.getByRole('button', { name: /Sunset-Spot/ }).click()
  await P.waitForTimeout(400)
  await P.getByRole('button', { name: /Selbst starten/ }).click()
  await P.waitForURL(/#\/mission\//)
  const m = (await db()).missions.find((x) => x.title === 'Sunset-Spot')
  await ctx.setGeolocation({ latitude: m.lat, longitude: m.lng, accuracy: 5 })
  await P.getByRole('button', { name: /Check-in/ }).first().click()
  await P.getByRole('button', { name: /Jetzt einchecken/ }).click()
  await dismissReward()
  ok(`GPS-Check-in am Hotspot „${m.placeName}“`)

  // the check-in uncovered a block of the territory
  await P.goto(URL_ + '#/world')
  const rev = P.getByRole('button', { name: /^Revier: 1 Blocks/ })
  await rev.waitFor()
  await rev.click()
  await P.waitForTimeout(1500)
  await shot('story-02-territory')
  ok('Revier: 1 Block aufgedeckt, Nebel über dem Rest')

  // close act 1 – once
  const before = (await db()).profiles['demo-player'].credits
  await P.getByRole('button', { name: /^Story: Akt 1/ }).click()
  await P.getByRole('button', { name: 'Akt abschließen' }).click()
  await P.getByText('Akt 1 abgeschlossen').first().waitFor()
  await P.getByText('Die Leute fangen an, über dich zu reden.', { exact: false }).waitFor()
  await P.getByRole('heading', { name: 'Routine ist eine Waffe' }).waitFor()
  await shot('story-03-act2')
  let d = await db()
  assert(d.story['demo-player'].join() === '1', 'act 1 stored')
  assert(d.profiles['demo-player'].credits === before + 150, `+150 credits (${before} → ${d.profiles['demo-player'].credits})`)
  assert(d.tx.filter((t) => t.sourceType === 'story').length === 2, 'xp + credits booked once')
  ok('Akt 1 abgeschlossen: +100 XP, +150 Credits, Junos Antwort, Akt 2 beginnt')

  await P.reload()
  await P.getByRole('heading', { name: 'Routine ist eine Waffe' }).waitFor()
  assert(await P.getByRole('button', { name: 'Noch nicht bereit' }).isDisabled(), 'act 2 not ready')
  d = await db()
  assert(d.tx.filter((t) => t.sourceType === 'story').length === 2, 'no double booking after reload')
  ok('Nach Neustart: Akt 2 aktiv, keine Doppelbuchung')

  // crew coup: own missions + Nova's count toward one weekly goal
  await P.goto(URL_ + '#/crew')
  const coup = P.getByTestId('coup')
  await coup.waitFor()
  d = await db()
  const goal = 4 + 3 * 1
  assert((await coup.innerText()).includes(`2\n / ${goal}`) || (await coup.innerText()).includes(`2 / ${goal}`), 'coup shows 2/' + goal + ': ' + (await coup.innerText()))
  assert(!(await coup.getByRole('button', { name: 'Beute kassieren' }).count()), 'not claimable yet')
  await shot('story-04-coup')
  ok(`Crew-Coup: 2 von ${goal} (Tutorial + Check-in), noch nicht kassierbar`)

  // Nova finishes five missions this week (simulated crew activity in the demo store)
  await P.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('sq-demo-db-v1'))
    for (let i = 0; i < 5; i++) d.completions.push({ id: 'nova-c' + i, assignmentId: 'x', userId: 'demo-nova', creatorId: 'demo-nova', xp: 40, credits: 20, bond: 0, capped: false, createdAt: new Date().toISOString() })
    localStorage.setItem('sq-demo-db-v1', JSON.stringify(d))
  })
  await P.reload()
  const before2 = (await db()).profiles['demo-player'].credits
  await coup.getByRole('button', { name: 'Beute kassieren' }).click()
  await coup.getByText('Beute kassiert').waitFor()
  d = await db()
  assert(d.profiles['demo-player'].credits === before2 + 110, `+110 credits (${before2} → ${d.profiles['demo-player'].credits})`)
  assert(d.tx.filter((t) => t.sourceType === 'coup').length === 2, 'coup booked once')
  await P.reload()
  await coup.getByText('Beute kassiert').waitFor()
  assert((await db()).tx.filter((t) => t.sourceType === 'coup').length === 2, 'no double booking')
  await shot('story-05-coup-claimed')
  ok('Crew-Coup geschafft: +80 XP, +110 Credits, einmalig')

  assert(!errors.length, 'Keine Fehler: ' + errors.join(' | '))
  console.log('\n✓ story flow passed')
} catch (e) {
  await shot('story-fail').catch(() => {})
  console.error(e.message, errors)
  process.exitCode = 1
} finally {
  await browser.close()
}
