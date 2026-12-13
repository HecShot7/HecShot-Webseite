// End-to-end smoke test against a REAL Supabase backend (auth, PostgREST,
// RPCs, realtime, storage policies) – two players in two separate browsers.
//
// Locally:  npx supabase start   (in a project with these migrations)
//           VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=<anon> npm run build
//           npx vite preview --port 4174 &  then  node scripts/e2e-supabase.mjs http://localhost:4174/
// Against a staging project: build with its URL and anon key; e-mail confirmation
// must be off for the throwaway test accounts. The script deletes both accounts at the end.
import { createRequire } from 'node:module'
import { randomBytes } from 'node:crypto'
const { chromium } = createRequire(import.meta.url)('playwright')

const URL_ = process.argv[2] ?? 'http://localhost:4174/'
const OUT = new URL('../test-results/', import.meta.url).pathname
const errors = []
let step = 0
const ok = (m) => console.log(`✓ ${String(++step).padStart(2, '0')} ${m}`)
const assert = (c, m) => { if (!c) throw new Error('Assertion failed: ' + m) }
const run = randomBytes(3).toString('hex')
const PASSWORD = 'sq-' + randomBytes(12).toString('hex')

const browser = await chromium.launch()
const player = async (tag) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 48.4721, longitude: 7.9405 }, permissions: ['geolocation'] })
  await ctx.route(/openfreemap|nominatim|overpass|tile\.openstreetmap/, (r) => r.abort())
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`))
  p.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource|AJAXError|Failed to fetch|WebSocket/.test(m.text())) errors.push(`${tag} console: ${m.text()}`)
  })
  return p
}
const userId = (p) => p.evaluate(() => {
  const k = Object.keys(localStorage).find((x) => x.startsWith('sb-') && x.endsWith('-auth-token'))
  return k ? JSON.parse(localStorage.getItem(k)).user.id : null
})
const dismissReward = async (p) => {
  const layer = p.getByRole('dialog', { name: 'Mission Complete' })
  await layer.waitFor({ timeout: 15000 })
  await p.waitForTimeout(3200)
  for (let i = 0; i < 4 && (await layer.count()); i++) { await layer.click({ position: { x: 195, y: 780 } }); await p.waitForTimeout(700) }
}

async function signUpAndOnboard(p, name) {
  await p.goto(URL_)
  await p.getByRole('button', { name: 'Press Start' }).click()
  await p.getByLabel('E-Mail').fill(`sq-e2e-${run}-${name.toLowerCase()}@example.com`)
  await p.getByLabel('Passwort').fill(PASSWORD)
  await p.getByRole('button', { name: 'Account erstellen' }).click()
  await p.getByRole('button', { name: /Los geht/ }).click({ timeout: 20000 })
  await p.getByLabel('Spielername').fill(name)
  await p.getByRole('button', { name: 'Weiter', exact: true }).click()
  await p.getByText('Dein Look').waitFor()
  await p.getByRole('button', { name: 'Weiter', exact: true }).click()
  await p.getByRole('button', { name: 'Abenteuer' }).click()
  await p.getByRole('button', { name: 'Weiter', exact: true }).click()
  await p.getByRole('button', { name: 'Weiter', exact: true }).click()
  await p.getByRole('button', { name: /Weiter zur ersten Mission/ }).click()
  for (const t of ['Charakter erstellt', 'Interessen gewählt', 'Bereit für die offene Welt']) await p.getByRole('button', { name: t }).click()
  await p.getByRole('button', { name: 'Mission abschließen' }).click()
  await dismissReward(p)
  await p.getByRole('navigation', { name: 'Hauptnavigation' }).waitFor()
}

try {
  const A = await player('A')
  const B = await player('B')
  await signUpAndOnboard(A, 'Alex')
  await signUpAndOnboard(B, 'Bea')
  const [aId, bId] = [await userId(A), await userId(B)]
  assert(aId && bId && aId !== bId, 'two real accounts')
  ok('Zwei echte Accounts registriert, Onboarding + Tutorial-Mission (server-seitig belohnt)')

  // ---------- crew: code → request → accept (realtime on both sides) ----------
  await B.goto(URL_ + '#/crew')
  const codeBtn = B.getByRole('button', { name: /^Code [A-Z0-9]{6} kopieren$/ })
  await codeBtn.waitFor()
  const code = (await codeBtn.getAttribute('aria-label')).split(' ')[1]
  await A.goto(URL_ + '#/crew')
  await A.getByLabel('Crew-Code').fill(code)
  await A.getByRole('button', { name: 'Anfrage senden' }).click()
  await A.getByText('Anfrage gesendet').first().waitFor()
  await B.getByRole('button', { name: 'Annehmen' }).click({ timeout: 15000 })
  await A.getByText('Bea').first().waitFor({ timeout: 15000 })
  ok(`Crew: A schickt Code ${code}, B nimmt an – live bei beiden sichtbar`)

  // ---------- mission: A → B, accept, complete, confirm ----------
  await A.goto(URL_ + `#/new?to=${bId}`)
  await A.getByLabel('Missionstitel').fill('Kaffee am Mühlbach')
  await A.getByRole('button', { name: /Normal/ }).click()
  await A.getByRole('button', { name: /Mission senden/ }).click()
  await A.waitForTimeout(1500)
  await B.goto(URL_ + '#/phone')
  await B.getByText('Alex').first().click({ timeout: 15000 })
  await B.locator('text=Kaffee am Mühlbach >> visible=true').first().click({ timeout: 15000 })
  await B.getByRole('button', { name: 'Mission annehmen' }).click()
  await B.getByRole('button', { name: 'Mission abschließen' }).first().click()
  await B.getByRole('dialog').last().getByRole('button', { name: 'Zur Bestätigung senden' }).click()
  await B.getByText(/Wartet auf Bestätigung/).first().waitFor()
  ok('Mission über Chat zugestellt, angenommen und zur Bestätigung eingereicht')

  const missionUrl = B.url()
  await A.goto(URL_ + '#/' + missionUrl.split('#/')[1])
  await A.getByRole('button', { name: 'Bestätigen' }).click()
  await A.getByText(/\+\d+ Respekt für euer Duo/).waitFor({ timeout: 15000 })
  await dismissReward(B)
  ok('A bestätigt → B bekommt „Mission Complete“ live (Realtime)')

  // ---------- chat both ways ----------
  await B.goto(URL_ + '#/phone')
  await B.getByText('Alex').first().click()
  await B.getByRole('textbox', { name: 'Nachricht' }).fill('Danke, war schön!')
  await B.getByRole('button', { name: 'Senden', exact: true }).click()
  await A.goto(URL_ + '#/phone')
  await A.getByText('Bea').first().click()
  await A.locator('.whitespace-pre-wrap', { hasText: 'Danke, war schön!' }).waitFor({ timeout: 15000 })
  ok('Chat-Nachricht kommt beim anderen an')

  // ---------- server state as the player sees it ----------
  await B.goto(URL_ + '#/player')
  await B.waitForTimeout(1000)
  await B.screenshot({ path: OUT + 'supabase-player.png' })

  // ---------- privacy: export + delete ----------
  for (const [p, name] of [[A, 'A'], [B, 'B']]) {
    await p.goto(URL_ + '#/settings')
    const dl = p.waitForEvent('download', { timeout: 15000 })
    await p.getByRole('button', { name: 'Meine Daten exportieren' }).click()
    const file = await (await dl).path()
    const data = JSON.parse((await import('node:fs')).readFileSync(file, 'utf8'))
    assert(data.profile && Array.isArray(data.achievements) && Array.isArray(data.pushDevices), `${name}: export is complete`)
    await p.getByRole('button', { name: 'Account löschen' }).click()
    await p.getByRole('button', { name: 'Endgültig löschen' }).click()
    await p.getByRole('button', { name: /Demo-Modus/ }).waitFor({ timeout: 15000 })
  }
  ok('Datenexport (inkl. Erfolge, Push-Geräte) und Account-Löschung für beide')

  await A.getByRole('button', { name: 'Press Start' }).click()
  await A.getByRole('button', { name: 'Schon dabei? Anmelden' }).click()
  await A.getByLabel('E-Mail').fill(`sq-e2e-${run}-alex@example.com`)
  await A.getByLabel('Passwort').fill(PASSWORD)
  await A.getByRole('button', { name: 'Anmelden' }).click()
  await A.getByText(/E-Mail oder Passwort falsch|Invalid login credentials/).waitFor({ timeout: 10000 })
  ok('Gelöschter Account kann sich nicht mehr anmelden')

  if (errors.length) throw new Error(errors.join('\n'))
  console.log('\n✓ supabase flow passed')
} catch (e) {
  console.error('\n✗', e.message)
  if (errors.length) console.error(errors.join('\n'))
  for (const [i, p] of browser.contexts().entries()) await p.pages()[0]?.screenshot({ path: OUT + `supabase-fail-${i}.png` }).catch(() => undefined)
  process.exitCode = 1
} finally {
  await browser.close()
}
