// SIDEQUEST – OpenStreetMap proxy (Supabase Edge Function, Deno).
//
// Answers three lookups for signed-in players and caches the answers for
// everyone, so the public OSM services see a fraction of the traffic:
//   GET ?op=spots&lat=..&lng=..          hotspots around a point (Overpass)
//   GET ?op=search&q=..[&lat=..&lng=..]  place search (Nominatim)
//   GET ?op=reverse&lat=..&lng=..        name of a place (Nominatim)
// The Overpass query is built here from filters.json – clients can't send
// their own. Coordinates are snapped to a grid before they leave, so the
// upstream services never see a player's exact position.
//
// Secrets (optional): OVERPASS_URL, NOMINATIM_URL (own instances),
//   OSM_CONTACT – contact address for the User-Agent, as the Nominatim policy asks.
// Provided by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'npm:@supabase/supabase-js@2'
import FILTERS from './filters.json' with { type: 'json' }

const OVERPASS = Deno.env.get('OVERPASS_URL') ?? 'https://overpass-api.de/api/interpreter'
const NOMINATIM = Deno.env.get('NOMINATIM_URL') ?? 'https://nominatim.openstreetmap.org'
const UA = `SIDEQUEST/1.0 (${Deno.env.get('OSM_CONTACT') ?? 'game server'})`
const DAY = 24 * 60 * 60 * 1000

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'GET, OPTIONS',
}
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json', ...extra } })

const num = (v: string | null, min: number, max: number) => {
  const n = Number(v)
  return v !== null && v !== '' && Number.isFinite(n) && n >= min && n <= max ? n : null
}
const snap = (v: number, step: number) => Math.round(v / step) * step

// Nominatim allows one request per second: serialise them per instance.
let nominatimQueue: Promise<unknown> = Promise.resolve()
function nominatim(url: string): Promise<Response> {
  const run = nominatimQueue.then(async () => {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'de' } })
    await new Promise((r) => setTimeout(r, 1100))
    return res
  })
  nominatimQueue = run.catch(() => undefined)
  return run
}

async function cached(key: string, ttlMs: number, load: () => Promise<unknown>): Promise<{ body: unknown; hit: boolean }> {
  const { data } = await db.from('osm_cache').select('body, expires_at').eq('key', key).maybeSingle()
  if (data && new Date(data.expires_at).getTime() > Date.now()) return { body: data.body, hit: true }
  const body = await load()
  await db.from('osm_cache').upsert({ key, body, expires_at: new Date(Date.now() + ttlMs).toISOString() })
  return { body, hit: false }
}

class Upstream extends Error {
  constructor(public status: number) { super('upstream ' + status) }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'GET') return json({ error: 'Nur GET' }, 405)

  // who is asking (the platform already checked the JWT signature)
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '')
  const { data: auth } = await db.auth.getUser(token)
  if (!auth?.user) return json({ error: 'Bitte anmelden' }, 401)

  const q = new URL(req.url).searchParams
  const op = q.get('op')
  try {
    if (op === 'spots') {
      const lat = num(q.get('lat'), -90, 90)
      const lng = num(q.get('lng'), -180, 180)
      if (lat === null || lng === null) return json({ error: 'Ungültige Position' }, 400)
      // ~1 km grid: everyone in the same square shares one answer for a week
      const sl = snap(lat, 0.01), sg = snap(lng, 0.01)
      const key = `spots:${sl.toFixed(2)}:${sg.toFixed(2)}`
      const rate = await db.rpc('osm_rate_ok', { p_user: auth.user.id })
      if (rate.data !== true) return json({ error: 'Zu viele Anfragen – versuch es gleich nochmal.' }, 429)
      const { body, hit } = await cached(key, 7 * DAY, async () => {
        const around = `(around:2200,${sl.toFixed(4)},${sg.toFixed(4)})`
        const query = `[out:json][timeout:25];(${(FILTERS as string[]).map((f) => `nwr${f}${around};`).join('')});out center tags 600;`
        const res = await fetch(OVERPASS, { method: 'POST', headers: { 'User-Agent': UA }, body: new URLSearchParams({ data: query }) })
        if (!res.ok) throw new Upstream(res.status)
        const data = (await res.json()) as { elements?: unknown[] }
        return { elements: data.elements ?? [] }
      })
      return json(body, 200, { 'x-cache': hit ? 'hit' : 'miss' })
    }

    if (op === 'search') {
      const text = (q.get('q') ?? '').trim().slice(0, 120)
      if (text.length < 2) return json([], 200)
      const lat = num(q.get('lat'), -90, 90)
      const lng = num(q.get('lng'), -180, 180)
      const params = new URLSearchParams({ q: text, format: 'jsonv2', limit: '7', 'accept-language': 'de', addressdetails: '0' })
      let area = ''
      if (lat !== null && lng !== null) {
        const sl = snap(lat, 0.1), sg = snap(lng, 0.1), d = 0.6
        params.set('viewbox', `${sg - d},${sl + d},${sg + d},${sl - d}`)
        area = `:${sl.toFixed(1)}:${sg.toFixed(1)}`
      }
      const rate = await db.rpc('osm_rate_ok', { p_user: auth.user.id })
      if (rate.data !== true) return json({ error: 'Zu viele Anfragen – versuch es gleich nochmal.' }, 429)
      const { body, hit } = await cached(`search:${text.toLowerCase()}${area}`, 30 * DAY, async () => {
        const res = await nominatim(`${NOMINATIM}/search?${params}`)
        if (!res.ok) throw new Upstream(res.status)
        return await res.json()
      })
      return json(body, 200, { 'x-cache': hit ? 'hit' : 'miss' })
    }

    if (op === 'reverse') {
      const lat = num(q.get('lat'), -90, 90)
      const lng = num(q.get('lng'), -180, 180)
      if (lat === null || lng === null) return json({ error: 'Ungültige Position' }, 400)
      // ~10 m grid is enough to name a place
      const sl = snap(lat, 0.0001), sg = snap(lng, 0.0001)
      const rate = await db.rpc('osm_rate_ok', { p_user: auth.user.id })
      if (rate.data !== true) return json({ error: 'Zu viele Anfragen – versuch es gleich nochmal.' }, 429)
      const { body, hit } = await cached(`reverse:${sl.toFixed(4)}:${sg.toFixed(4)}`, 30 * DAY, async () => {
        const res = await nominatim(`${NOMINATIM}/reverse?format=jsonv2&zoom=17&accept-language=de&lat=${sl.toFixed(4)}&lon=${sg.toFixed(4)}`)
        if (!res.ok) throw new Upstream(res.status)
        return await res.json()
      })
      return json(body, 200, { 'x-cache': hit ? 'hit' : 'miss' })
    }

    return json({ error: 'Unbekannte Abfrage' }, 400)
  } catch (e) {
    const status = e instanceof Upstream && e.status === 429 ? 429 : 502
    console.error('osm-proxy', op, e instanceof Error ? e.message : e)
    return json({ error: status === 429 ? 'Zu viele Anfragen – versuch es gleich nochmal.' : 'Kartendienst gerade nicht erreichbar.' }, status)
  }
})
