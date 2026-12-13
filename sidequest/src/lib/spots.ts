import { SPOT, SPOT_CATS, type SpotCat } from '../game/spotMeta'
import { distanceM } from '../game/rules'
import { osmLookup } from './osm'

/**
 * Hotspots: real places around the player from OpenStreetMap (Overpass API).
 * Only fetched when the player taps "Hotspots" – never in the background –
 * and only the map area is sent, nothing about the player.
 */
export interface Spot {
  id: string
  cat: SpotCat
  name: string
  lat: number
  lng: number
}

const OVERPASS = import.meta.env.VITE_OVERPASS_URL || 'https://overpass-api.de/api/interpreter'
const PER_CAT = 14
const CACHE_MS = 60 * 60 * 1000

type Filter = { key: string; op: 'has' | '=' | '~'; value?: string }[]
const parse = (f: string): Filter =>
  [...f.matchAll(/\["([^"]+)"(?:(=|~)"([^"]+)")?\]/g)].map((m) => ({ key: m[1], op: (m[2] as '=' | '~' | undefined) ?? 'has', value: m[3] }))
const MATCHERS = SPOT_CATS.flatMap((cat) => SPOT[cat].osm.map((f) => ({ cat, filter: parse(f) })))

/** which hotspot kind an OSM element belongs to (first match wins) */
export function classify(tags: Record<string, string>): SpotCat | null {
  for (const { cat, filter } of MATCHERS) {
    if (
      filter.every((c) => {
        const v = tags[c.key]
        if (v === undefined) return false
        if (c.op === '=') return v === c.value
        if (c.op === '~') return new RegExp(`^(${c.value})$`).test(v)
        return true
      })
    )
      return cat
  }
  return null
}

/** places that make sense without a name (a viewpoint is a viewpoint) */
const UNNAMED_OK: SpotCat[] = ['viewpoint', 'gym', 'sport', 'water']

interface OsmElement {
  type: string
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

export function spotsFromOverpass(elements: OsmElement[], lat: number, lng: number): Spot[] {
  const out: Spot[] = []
  const seen = new Set<string>()
  for (const e of elements) {
    const tags = e.tags ?? {}
    const cat = classify(tags)
    const p = e.center ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null)
    if (!cat || !p) continue
    const name = tags.name ?? (UNNAMED_OK.includes(cat) ? SPOT[cat].label : null)
    if (!name) continue
    const key = `${cat}:${name}:${p.lat.toFixed(3)}:${p.lon.toFixed(3)}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ id: `${e.type}/${e.id}`, cat, name, lat: p.lat, lng: p.lon })
  }
  // closest first, at most PER_CAT per kind so cafés don't drown out everything else
  out.sort((x, y) => distanceM(lat, lng, x.lat, x.lng) - distanceM(lat, lng, y.lat, y.lng))
  const count: Partial<Record<SpotCat, number>> = {}
  return out.filter((s) => (count[s.cat] = (count[s.cat] ?? 0) + 1) <= PER_CAT)
}

export async function fetchSpots(lat: number, lng: number, radius = 1800): Promise<Spot[]> {
  const key = `sq-spots:${lat.toFixed(2)}:${lng.toFixed(2)}:${radius}`
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { at: number; spots: Spot[] } | null
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.spots
  } catch {
    /* ignore broken cache */
  }
  const around = `(around:${radius},${lat.toFixed(5)},${lng.toFixed(5)})`
  const body = `[out:json][timeout:25];(${SPOT_CATS.flatMap((c) => SPOT[c].osm.map((f) => `nwr${f}${around};`)).join('')});out center tags 600;`
  const ctl = new AbortController()
  const t = window.setTimeout(() => ctl.abort(), 30000)
  try {
    const json = await osmLookup<{ elements: OsmElement[] }>('spots', { lat: lat.toFixed(5), lng: lng.toFixed(5) }, async () => {
      const res = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: body }), signal: ctl.signal })
      if (!res.ok) throw new Error(res.status === 429 ? 'Zu viele Anfragen – versuch es gleich nochmal.' : 'Hotspots gerade nicht erreichbar.')
      return res.json()
    })
    const spots = spotsFromOverpass(json.elements ?? [], lat, lng)
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), spots }))
    return spots
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Zu viele')) throw e
    throw new Error('Hotspots gerade nicht erreichbar.')
  } finally {
    window.clearTimeout(t)
  }
}

/** Demo mode only, when OpenStreetMap can't be reached: well-known real places. */
const BERLIN_SPOTS: Spot[] = (
  [
    ['park', 'Großer Tiergarten', 52.5145, 13.3501],
    ['park', 'Tempelhofer Feld', 52.4734, 13.4017],
    ['park', 'Mauerpark', 52.5433, 13.4027],
    ['park', 'Volkspark Friedrichshain', 52.5279, 13.4352],
    ['park', 'Görlitzer Park', 52.4964, 13.437],
    ['viewpoint', 'Teufelsberg', 52.4977, 13.241],
    ['viewpoint', 'Kreuzberg im Viktoriapark', 52.4875, 13.3802],
    ['viewpoint', 'Kuppel des Reichstags', 52.5186, 13.3762],
    ['sight', 'Brandenburger Tor', 52.5163, 13.3777],
    ['sight', 'East Side Gallery', 52.505, 13.4397],
    ['sight', 'Berliner Dom', 52.5191, 13.401],
    ['sight', 'Oberbaumbrücke', 52.5019, 13.4457],
    ['sight', 'Fernsehturm', 52.5208, 13.4094],
    ['museum', 'Pergamonmuseum', 52.5212, 13.3969],
    ['museum', 'Neues Museum', 52.52, 13.3978],
    ['museum', 'Hamburger Bahnhof', 52.5284, 13.3722],
    ['museum', 'Deutsches Technikmuseum', 52.4986, 13.3778],
    ['water', 'Strandbad Wannsee', 52.438, 13.179],
    ['water', 'Badeschiff', 52.4975, 13.4538],
    ['water', 'Plötzensee', 52.5435, 13.329],
    ['market', 'Markthalle Neun', 52.502, 13.4318],
    ['market', 'Winterfeldtmarkt', 52.4965, 13.3495],
    ['culture', 'Kino International', 52.52, 13.4223],
    ['culture', 'Volksbühne', 52.5268, 13.4115],
    ['library', 'Staatsbibliothek Potsdamer Straße', 52.5076, 13.37],
    ['library', 'Grimm-Zentrum', 52.5205, 13.3917],
    ['cafe', 'Café am Neuen See', 52.5101, 13.3434],
    ['bar', 'Prater Garten', 52.5404, 13.4103],
    ['bar', 'Klunkerkranich', 52.4813, 13.4321],
    ['food', 'Curry 36', 52.4932, 13.3876],
    ['sport', 'Jahn-Sportpark', 52.5409, 13.4058],
  ] as [SpotCat, string, number, number][]
).map(([cat, name, lat, lng], i) => ({ id: `demo/b${i}`, cat, name, lat, lng }))

const ORTENAU_SPOTS: Spot[] = (
  [
    ['park', 'Zwinger-Park Offenburg', 48.4703, 7.9431],
    ['park', 'Gifizsee', 48.4581, 7.9302],
    ['park', 'Stadtpark Lahr', 48.3378, 7.8665],
    ['park', 'Garten der zwei Ufer, Kehl', 48.5698, 7.8051],
    ['viewpoint', 'Burg Ortenberg', 48.4489, 7.9736],
    ['viewpoint', 'Schloss Staufenberg', 48.5262, 8.0352],
    ['viewpoint', 'Hohengeroldseck', 48.3309, 7.9566],
    ['viewpoint', 'Brandeckturm', 48.4371, 8.0167],
    ['sight', 'Altes Rathaus Offenburg', 48.4721, 7.9405],
    ['sight', 'Passerelle des Deux Rives', 48.5689, 7.8012],
    ['sight', 'Storchenturm Lahr', 48.3402, 7.8705],
    ['sight', 'Stadtmauer Gengenbach (Kinzigtor)', 48.4049, 8.0158],
    ['sight', 'Allerheiligen-Wasserfälle', 48.5359, 8.2077],
    ['museum', 'Museum im Ritterhaus', 48.4717, 7.9419],
    ['museum', 'Vogtsbauernhöfe Gutach', 48.2611, 8.2049],
    ['museum', 'Haus zum Löwenberg Gengenbach', 48.4046, 8.0153],
    ['water', 'Freibad Stegermatt', 48.4656, 7.9228],
    ['water', 'Rheinufer Kehl', 48.5728, 7.8063],
    ['market', 'Wochenmarkt Offenburg', 48.4726, 7.9426],
    ['market', 'Marktplatz Lahr', 48.3396, 7.8728],
    ['culture', 'Reithalle Offenburg', 48.4728, 7.9462],
    ['culture', 'Salmen Offenburg', 48.4713, 7.9433],
    ['culture', 'Parktheater Lahr', 48.3377, 7.8686],
    ['library', 'Stadtbibliothek Offenburg', 48.4745, 7.9447],
    ['sport', 'Karl-Heitz-Stadion', 48.4652, 7.9476],
    ['sight', 'Europa-Park Rust', 48.2665, 7.722],
  ] as [SpotCat, string, number, number][]
).map(([cat, name, lat, lng], i) => ({ id: `demo/o${i}`, cat, name, lat, lng }))

/** The demo set nearest to a point (Ortenau or Berlin) and where to look at it. */
export function demoSpots(lat: number, lng: number): { region: string; spots: Spot[]; lat: number; lng: number } {
  const ortenau = Math.hypot(lat - 48.47, (lng - 7.94) * 0.66) < Math.hypot(lat - 52.51, (lng - 13.39) * 0.61)
  return ortenau
    ? { region: 'der Ortenau', spots: ORTENAU_SPOTS, lat: 48.468, lng: 7.945 }
    : { region: 'Berlin', spots: BERLIN_SPOTS, lat: 52.512, lng: 13.395 }
}
