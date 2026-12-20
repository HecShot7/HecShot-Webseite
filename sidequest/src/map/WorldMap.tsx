import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

// the bundler moves maplibre into our chunk, so tell it where its worker lives
maplibregl.setWorkerUrl(new URL(workerUrl, location.href).href)
import { BUNDLED, BUNDLED_CENTER, viceStyle } from './style'

if (BUNDLED) {
  // tiles & glyphs shipped with the test link as base64 JSON (the artifact host serves no binary map formats):
  // map/{z}/{x}.json = { "<y>": gzip'd MVT } per tile column (listed in map/index.json), map/fonts/<Font-Name>/<range>.json = { b64 }
  const packs = new Map<string, Promise<Record<string, string>>>()
  const load = (path: string) => {
    let p = packs.get(path)
    if (!p) {
      p = fetch(new URL(path, document.baseURI)).then((r) => (r.ok ? r.json() : {}), () => ({}))
      packs.set(path, p)
    }
    return p
  }
  const bytes = (b64: string) => {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }
  maplibregl.addProtocol('sqmap', async (params) => {
    const rest = params.url.slice('sqmap://'.length)
    let b64: string | undefined
    if (rest.startsWith('tiles/')) {
      const [z, x, y] = rest.slice(6).split('/')
      // map/index.json lists the shipped columns, so empty areas between regions cost no request
      const have = (await load('map/index.json')) as unknown as Record<string, number[]>
      if (have[z]?.includes(Number(x))) b64 = (await load(`map/${z}/${x}.json`))[y]
    } else {
      const [stack, range] = decodeURIComponent(rest.slice(6)).split('/')
      b64 = (await load(`map/fonts/${stack.split(',')[0].trim().replace(/ /g, '-')}/${range}.json`)).b64
    }
    if (!b64) return { data: new ArrayBuffer(0) }
    const buf = bytes(b64)
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      return { data: await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }
    }
    return { data: buf.buffer }
  })
}
import { iconSvg } from '../components/Icon'
import { prefs, usePrefs } from '../lib/prefs'
import type { Pos } from '../lib/geo'

export interface MapPoint {
  id: string
  lat: number
  lng: number
  color: string
  icon: string
  label: string
  shape: 'mission' | 'place' | 'spot'
  emphasis?: 'active' | 'normal' | 'dim'
}

export interface WorldMapHandle {
  flyTo(lat: number, lng: number, zoom?: number): void
  fit(points: { lat: number; lng: number }[]): void
  center(): { lat: number; lng: number }
}

export interface Props {
  points: MapPoint[]
  player: Pos | null
  /** picture of the player's own 3D face for the position blip */
  playerFace?: string | null
  route: { lat: number; lng: number } | null
  draft: { lat: number; lng: number } | null
  onPointClick(id: string): void
  onLongPress(lat: number, lng: number): void
  onTap?(lat: number, lng: number): void
  onTilesError?(failed: boolean): void
  initial?: { lat: number; lng: number; zoom: number }
  flat?: boolean
  /** uncovered ~200 m blocks [lat index, lng index, check-ins] (index × 0.002°) */
  territory?: [number, number, number][]
  /** darken everything outside the territory */
  fog?: boolean
}

const CELL = 0.002
function cellRing(i: number, j: number, reverse = false): [number, number][] {
  const s = i * CELL - CELL / 2, n = i * CELL + CELL / 2, w = j * CELL - CELL / 2, e = j * CELL + CELL / 2
  const ring: [number, number][] = [[w, s], [e, s], [e, n], [w, n], [w, s]]
  return reverse ? ring.reverse() : ring
}
function territoryData(cells: [number, number, number][]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: cells.map(([i, j, n]) => ({ type: 'Feature', properties: { n }, geometry: { type: 'Polygon', coordinates: [cellRing(i, j)] } })),
  }
}
function fogData(cells: [number, number, number][], on: boolean): GeoJSON.FeatureCollection {
  if (!on) return { type: 'FeatureCollection', features: [] }
  const world: [number, number][] = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, ...cells.map(([i, j]) => cellRing(i, j, true))] } }],
  }
}

function markerHtml(p: MapPoint) {
  const dim = p.emphasis === 'dim'
  if (p.shape === 'spot') {
    return `<div class="sq-pin" style="opacity:${dim ? 0.55 : 0.95}">
      <div style="width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:${p.color}26;backdrop-filter:blur(2px);border:1.5px solid ${p.color};box-shadow:0 0 10px ${p.color}55;color:${p.color}">${iconSvg(p.icon, 14, p.color, 2.2)}</div>
    </div>`
  }
  if (p.shape === 'place') {
    return `<div class="sq-pin" style="--c:${p.color};opacity:${dim ? 0.6 : 1}">
      <div style="width:30px;height:30px;border-radius:999px;display:grid;place-items:center;background:#13121A;border:2px solid ${p.color};box-shadow:0 0 14px ${p.color}66;color:${p.color}">${iconSvg(p.icon, 15)}</div>
    </div>`
  }
  const active = p.emphasis === 'active'
  return `<div class="sq-pin ${active ? 'marker-float' : ''}" style="position:relative;opacity:${dim ? 0.55 : 1}">
    ${active ? `<span class="marker-pulse" style="position:absolute;left:50%;top:50%;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:999px;border:2px solid ${p.color}"></span>` : ''}
    <div style="width:${active ? 38 : 32}px;height:${active ? 38 : 32}px;transform:rotate(45deg);border-radius:9px;display:grid;place-items:center;background:linear-gradient(135deg,${p.color},${p.color}aa);box-shadow:0 0 18px ${p.color}88, inset 0 0 0 2px #13121A55">
      <span style="transform:rotate(-45deg);color:#13121A;display:grid">${iconSvg(p.icon, active ? 19 : 16, '#13121A', 2.4)}</span>
    </div>
  </div>`
}

/** Neon street grid used when map tiles can't be loaded (offline, blocked hosts).
 *  Spacing follows the zoom so it always reads as a city grid; rebuilt on every move. */
function gridData(b: { west: number; east: number; south: number; north: number }, zoom: number): FeatureCollection {
  const step = 360 / Math.pow(2, Math.round(zoom)) / 16
  const features: FeatureCollection['features'] = []
  const x0 = Math.floor(b.west / step) - 2
  const x1 = Math.ceil(b.east / step) + 2
  const y0 = Math.floor(b.south / (step * 0.62)) - 2
  const y1 = Math.ceil(b.north / (step * 0.62)) + 2
  for (let i = x0; i <= x1; i++)
    features.push({ type: 'Feature', properties: { major: i % 4 === 0 }, geometry: { type: 'LineString', coordinates: [[i * step, y0 * step * 0.62], [i * step, y1 * step * 0.62]] } })
  for (let j = y0; j <= y1; j++)
    features.push({ type: 'Feature', properties: { major: j % 4 === 0 }, geometry: { type: 'LineString', coordinates: [[x0 * step, j * step * 0.62], [x1 * step, j * step * 0.62]] } })
  return { type: 'FeatureCollection', features }
}

function routeData(from: Pos | null, to: { lat: number; lng: number } | null): FeatureCollection {
  if (!from || !to) return { type: 'FeatureCollection', features: [] }
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[from.lng, from.lat], [to.lng, to.lat]] } }],
  }
}

export const WorldMap = forwardRef<WorldMapHandle, Props>(function WorldMap(props, ref) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef(new Map<string, { marker: Marker; html: string }>())
  const playerMarker = useRef<Marker | null>(null)
  const draftMarker = useRef<Marker | null>(null)
  const cb = useRef(props)
  cb.current = props
  const [failed, setFailed] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const p = usePrefs()

  // device preferences: perspective, rotation, labels, 3D buildings
  useEffect(() => {
    const m = map.current
    if (!m || !loaded) return
    if (p.mapRotate) {
      m.dragRotate.enable()
      m.touchZoomRotate.enableRotation()
    } else {
      m.dragRotate.disable()
      m.touchZoomRotate.disableRotation()
      if (m.getBearing() !== 0) m.easeTo({ bearing: 0 })
    }
    if (!cb.current.flat) m.easeTo({ pitch: p.mapPitch ? 38 : 0 })
    const vis = (ids: string[], on: boolean) => ids.forEach((id) => m.getLayer(id) && m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'))
    vis(['road-name', 'water-name', 'place-minor', 'place-city'], p.mapLabels)
    vis(['building'], p.mapBuildings)
  }, [loaded, p.mapRotate, p.mapPitch, p.mapLabels, p.mapBuildings])

  useImperativeHandle(ref, () => ({
    flyTo(lat, lng, zoom) {
      map.current?.flyTo({ center: [lng, lat], zoom: zoom ?? Math.max(map.current.getZoom(), 14), speed: 1.4, curve: 1.5, essential: true })
    },
    fit(points) {
      if (!map.current || !points.length) return
      if (points.length === 1) return void map.current.flyTo({ center: [points[0].lng, points[0].lat], zoom: 14 })
      const b = new maplibregl.LngLatBounds()
      points.forEach((p) => b.extend([p.lng, p.lat]))
      map.current.fitBounds(b, { padding: { top: 170, bottom: 220, left: 50, right: 50 }, maxZoom: 15, duration: 1200 })
    },
    center() {
      const c = map.current?.getCenter()
      return { lat: c?.lat ?? 0, lng: c?.lng ?? 0 }
    },
  }))

  // init
  useEffect(() => {
    if (!el.current) return
    let m: MlMap
    try {
      const init = cb.current.initial ?? (BUNDLED ? BUNDLED_CENTER : { lat: 51.16, lng: 10.45, zoom: 5.3 })
      m = new maplibregl.Map({
        container: el.current,
        style: viceStyle(),
        center: [init.lng, init.lat],
        zoom: init.zoom,
        pitch: cb.current.flat || !prefs().mapPitch ? 0 : 38,
        maxPitch: 60,
        attributionControl: { compact: true },
        dragRotate: prefs().mapRotate,
        fadeDuration: 200,
      })
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'WebGL nicht verfügbar')
      return
    }
    map.current = m
    let tileErrors = 0
    // isStyleLoaded() stays false while a source fails, so track the parsed style ourselves
    let styleReady = false
    let gridWanted = false
    m.on('style.load', () => {
      styleReady = true
      if (gridWanted) showGrid()
    })
    const gridNow = () => {
      const b = m.getBounds()
      return gridData({ west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth() }, m.getZoom())
    }
    const showGrid = () => {
      gridWanted = true
      if (!styleReady || m.getSource('grid')) return
      m.addSource('grid', { type: 'geojson', data: gridNow() })
      const before = m.getLayer('route-glow') ? 'route-glow' : undefined
      m.addLayer(
        {
          id: 'grid',
          type: 'line',
          source: 'grid',
          paint: {
            'line-color': ['case', ['get', 'major'], '#F498C3', '#A18AFF'],
            'line-opacity': ['case', ['get', 'major'], 0.34, 0.16],
            'line-width': ['case', ['get', 'major'], 1.6, 0.8],
          },
        },
        before,
      )
    }
    m.on('moveend', () => {
      const src = m.getSource('grid') as maplibregl.GeoJSONSource | undefined
      src?.setData(gridNow())
    })
    m.on('error', (e) => {
      const msg = String((e as unknown as { error?: { message?: string } }).error?.message ?? '')
      if (/Failed to fetch|NetworkError|AJAXError|load/i.test(msg)) {
        // a failed TileJSON (no tile attached) means the whole basemap is gone; single tiles may just be flaky
        const sourceLevel = !(e as unknown as { tile?: unknown }).tile
        tileErrors += sourceLevel ? 4 : 1
        if (tileErrors > 3) {
          cb.current.onTilesError?.(true)
          showGrid()
        }
      }
    })
    m.on('data', (e) => {
      const d = e as { dataType?: string; sourceId?: string; tile?: unknown; sourceDataType?: string }
      // only real basemap data counts as recovery (not our own grid/route sources)
      if (d.dataType === 'source' && d.sourceId === 'omt' && (d.tile || d.sourceDataType === 'metadata') && tileErrors > 0) {
        tileErrors = 0
        cb.current.onTilesError?.(false)
        if (m.getLayer('grid')) m.removeLayer('grid')
        if (m.getSource('grid')) m.removeSource('grid')
      }
    })
    m.on('load', () => {
      if (tileErrors > 3) showGrid()
      // territory: fog outside, glowing blocks inside
      m.addSource('fog', { type: 'geojson', data: fogData(cb.current.territory ?? [], !!cb.current.fog) })
      m.addLayer({ id: 'fog', type: 'fill', source: 'fog', paint: { 'fill-color': '#13121A', 'fill-opacity': 0.55 } })
      m.addSource('territory', { type: 'geojson', data: territoryData(cb.current.territory ?? []) })
      m.addLayer({
        id: 'territory-fill',
        type: 'fill',
        source: 'territory',
        paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'n'], 1, '#A18AFF', 3, '#F498C3', 6, '#F2CE83'], 'fill-opacity': 0.22 },
      })
      m.addLayer({ id: 'territory-line', type: 'line', source: 'territory', paint: { 'line-color': '#F498C3', 'line-width': 1.4, 'line-opacity': 0.75 } })
      m.addSource('route', { type: 'geojson', data: routeData(null, null) })
      m.addLayer({ id: 'route-glow', type: 'line', source: 'route', paint: { 'line-color': '#F498C3', 'line-width': 10, 'line-opacity': 0.18, 'line-blur': 6 } })
      m.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': '#F498C3', 'line-width': 3, 'line-dasharray': [0.1, 2] },
      })
      setLoaded(true)
    })

    // long press (touch) + right click (desktop) → mark a place
    let timer: number | undefined
    let start: { x: number; y: number } | null = null
    const cancel = () => {
      window.clearTimeout(timer)
      start = null
    }
    m.on('touchstart', (e) => {
      if (e.originalEvent.touches.length > 1) return cancel()
      start = { x: e.point.x, y: e.point.y }
      const ll = e.lngLat
      timer = window.setTimeout(() => {
        if (start) cb.current.onLongPress(ll.lat, ll.lng)
      }, 550)
    })
    m.on('touchmove', (e) => {
      if (start && Math.hypot(e.point.x - start.x, e.point.y - start.y) > 10) cancel()
    })
    m.on('touchend', cancel)
    m.on('dragstart', cancel)
    m.on('contextmenu', (e) => cb.current.onLongPress(e.lngLat.lat, e.lngLat.lng))
    m.on('click', (e) => cb.current.onTap?.(e.lngLat.lat, e.lngLat.lng))
    return () => {
      cancel()
      m.remove()
      map.current = null
      // our own marker registry, not a DOM ref: clearing the live map is intended
      // eslint-disable-next-line react-hooks/exhaustive-deps
      markers.current.clear()
    }
  }, [])

  // markers diff
  useEffect(() => {
    const m = map.current
    if (!m) return
    const next = new Set(props.points.map((p) => p.id))
    for (const [id, entry] of markers.current) {
      if (!next.has(id)) {
        entry.marker.remove()
        markers.current.delete(id)
      }
    }
    for (const p of props.points) {
      const html = markerHtml(p)
      const existing = markers.current.get(p.id)
      if (existing) {
        existing.marker.setLngLat([p.lng, p.lat])
        if (existing.html !== html) {
          existing.marker.getElement().innerHTML = html
          existing.html = html
        }
        continue
      }
      const node = document.createElement('button')
      node.type = 'button'
      node.setAttribute('aria-label', p.label)
      node.style.cssText = 'background:none;border:0;padding:0;cursor:pointer'
      node.innerHTML = html
      node.addEventListener('click', (ev) => {
        ev.stopPropagation()
        cb.current.onPointClick(p.id)
      })
      const marker = new maplibregl.Marker({ element: node, anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(m)
      markers.current.set(p.id, { marker, html })
    }
  }, [props.points])

  // player
  useEffect(() => {
    const m = map.current
    if (!m) return
    if (!props.player) {
      playerMarker.current?.remove()
      playerMarker.current = null
      return
    }
    const html = props.playerFace
      ? `<div style="position:relative;width:44px;height:52px">
        <span class="marker-pulse" style="position:absolute;left:2px;top:2px;width:40px;height:40px;border-radius:999px;background:#A18AFF55"></span>
        <span style="position:absolute;left:2px;top:2px;width:40px;height:40px;border-radius:999px;overflow:hidden;border:3px solid #F3EFEF;box-shadow:0 0 18px #A18AFF;background:radial-gradient(circle at 50% 30%,#3a3350,#1b1924)">
          <img src="${props.playerFace}" alt="" style="width:100%;height:100%;object-fit:cover" draggable="false"/>
        </span>
        <span style="position:absolute;left:17px;top:41px;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:8px solid #F3EFEF"></span>
      </div>`
      : `<div style="position:relative;width:22px;height:22px">
        <span class="marker-pulse" style="position:absolute;inset:0;border-radius:999px;background:#A18AFF55"></span>
        <span style="position:absolute;inset:3px;border-radius:999px;background:#A18AFF;border:3px solid #F3EFEF;box-shadow:0 0 16px #A18AFF"></span>
      </div>`
    if (!playerMarker.current) {
      const node = document.createElement('div')
      node.setAttribute('aria-label', 'Dein Standort')
      node.innerHTML = html
      playerMarker.current = new maplibregl.Marker({ element: node, anchor: props.playerFace ? 'bottom' : 'center' }).setLngLat([props.player.lng, props.player.lat]).addTo(m)
    } else {
      playerMarker.current.setLngLat([props.player.lng, props.player.lat])
      const node = playerMarker.current.getElement()
      if (node.innerHTML !== html) {
        // the anchor differs between dot and blip: rebuild the marker
        playerMarker.current.remove()
        const fresh = document.createElement('div')
        fresh.setAttribute('aria-label', 'Dein Standort')
        fresh.innerHTML = html
        playerMarker.current = new maplibregl.Marker({ element: fresh, anchor: props.playerFace ? 'bottom' : 'center' }).setLngLat([props.player.lng, props.player.lat]).addTo(m)
      }
    }
  }, [props.player, props.playerFace])

  // draft pin (long-press target)
  useEffect(() => {
    const m = map.current
    if (!m) return
    draftMarker.current?.remove()
    draftMarker.current = null
    if (!props.draft) return
    const node = document.createElement('div')
    node.innerHTML = `<div class="marker-float" style="color:#F3EFEF;filter:drop-shadow(0 0 10px #F498C3)">${iconSvg('pin', 34, '#F498C3', 2.2)}</div>`
    draftMarker.current = new maplibregl.Marker({ element: node, anchor: 'bottom' }).setLngLat([props.draft.lng, props.draft.lat]).addTo(m)
  }, [props.draft])

  // territory + fog
  useEffect(() => {
    const m = map.current
    ;(m?.getSource('territory') as maplibregl.GeoJSONSource | undefined)?.setData(territoryData(props.territory ?? []))
    ;(m?.getSource('fog') as maplibregl.GeoJSONSource | undefined)?.setData(fogData(props.territory ?? [], !!props.fog))
  }, [props.territory, props.fog, loaded])

  // route line
  useEffect(() => {
    const src = map.current?.getSource('route') as maplibregl.GeoJSONSource | undefined
    src?.setData(routeData(props.player, props.route))
  }, [props.player, props.route, loaded])

  if (failed) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-midnight p-8 text-center">
        <div>
          <p className="display text-2xl">Karte nicht verfügbar</p>
          <p className="mt-2 text-sm text-mute">Dein Browser unterstützt kein WebGL ({failed}). Missionen findest du unter Quests.</p>
        </div>
      </div>
    )
  }
  return <div ref={el} className="absolute inset-0" style={p.mapBrightness !== 1 ? { filter: `brightness(${p.mapBrightness})` } : undefined} aria-label="Weltkarte" role="application" />
})
