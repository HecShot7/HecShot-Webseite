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

// coordinates checked against OpenStreetMap data (OpenFreeMap z14 tiles, Nov 2026)
const ORTENAU_SPOTS: Spot[] = (
  [
    ['park', 'Zwingerpark Offenburg', 48.4699, 7.9406],
    ['water', 'Gifizsee', 48.4579, 7.9372],
    ['park', 'Stadtpark Lahr', 48.3409, 7.8618],
    ['park', 'Garten der zwei Ufer, Kehl', 48.5697, 7.8059],
    ['viewpoint', 'Schloss Ortenberg', 48.4437, 7.9731],
    ['viewpoint', 'Schloss Staufenberg', 48.5012, 8.0278],
    ['viewpoint', 'Burg Hohengeroldseck', 48.3325, 7.9803],
    ['viewpoint', 'Brandeckturm', 48.4674, 8.0262],
    ['sight', 'Historisches Rathaus Offenburg', 48.4695, 7.9426],
    ['sight', 'Passerelle des Deux Rives', 48.5688, 7.8011],
    ['viewpoint', 'Storchenturm Lahr', 48.3391, 7.8725],
    ['sight', 'Kinzigtor Gengenbach', 48.4027, 8.0162],
    ['sight', 'Allerheiligen-Wasserfälle', 48.5311, 8.1888],
    ['museum', 'Museum im Ritterhaus', 48.4686, 7.9443],
    ['museum', 'Freilichtmuseum Vogtsbauernhof', 48.2714, 8.1987],
    ['museum', 'Museum Haus Löwenberg, Gengenbach', 48.4036, 8.0156],
    ['water', 'Freizeitbad Stegermatt', 48.4651, 7.9443],
    ['water', 'Rheindamm Kehl', 48.5723, 7.8054],
    ['market', 'Wochenmarkt Offenburg', 48.4696, 7.9430],
    ['market', 'Marktplatz Lahr', 48.3404, 7.8715],
    ['culture', 'Reithalle Offenburg', 48.4676, 7.9553],
    ['culture', 'Salmen Offenburg', 48.4678, 7.9468],
    ['culture', 'Parktheater Lahr', 48.3408, 7.8584],
    ['library', 'Stadtbibliothek Offenburg', 48.4685, 7.9555],
    ['sport', 'Karl-Heitz-Stadion', 48.4619, 7.9405],
    ['sight', 'Europa-Park Rust', 48.2690, 7.7215],
  ] as [SpotCat, string, number, number][]
).map(([cat, name, lat, lng], i) => ({ id: `demo/o${i}`, cat, name, lat, lng }))

/** The demo set nearest to a point (Ortenau or Berlin) and where to look at it. */
export function demoSpots(lat: number, lng: number): { region: string; spots: Spot[]; lat: number; lng: number } {
  const ortenau = Math.hypot(lat - 48.47, (lng - 7.94) * 0.66) < Math.hypot(lat - 52.51, (lng - 13.39) * 0.61)
  return ortenau
    ? { region: 'der Ortenau', spots: ORTENAU_SPOTS, lat: 48.468, lng: 7.945 }
    : { region: 'Berlin', spots: BERLIN_SPOTS, lat: 52.512, lng: 13.395 }
}
