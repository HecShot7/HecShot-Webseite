import type { StyleSpecification, ExpressionSpecification } from 'maplibre-gl'

/**
 * Custom "Vice Night" map style for OpenMapTiles-schema vector tiles.
 * Default tiles: OpenFreeMap (free, no key, OpenStreetMap data). Attribution is
 * mandatory and is shown by MapLibre's attribution control.
 */
export const TILES_URL = import.meta.env.VITE_MAP_TILES_URL || 'https://tiles.openfreemap.org/planet'
export const GLYPHS_URL = import.meta.env.VITE_MAP_GLYPHS_URL || 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'
/** Test-link build only (VITE_BUNDLED_MAP=1): tiles and fonts for a few regions ship with the app under map/,
 *  because the sandboxed preview can't reach any tile server. Production always uses the live tiles above. */
export const BUNDLED = import.meta.env.VITE_BUNDLED_MAP === '1'
export type BundledRegion = { id: 'ortenau' | 'berlin'; label: string; lat: number; lng: number; zoom: number }
export const BUNDLED_REGIONS: BundledRegion[] = [
  { id: 'ortenau', label: 'Ortenau', lat: 48.4721, lng: 7.9405, zoom: 12.4 },
  { id: 'berlin', label: 'Berlin', lat: 52.515, lng: 13.395, zoom: 12.6 },
]
export const BUNDLED_CENTER = BUNDLED_REGIONS[0]
export const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Daten von <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap-Mitwirkende</a>'

const name: ExpressionSpecification = ['coalesce', ['get', 'name:de'], ['get', 'name_int'], ['get', 'name']]
const roadClass = (classes: string[]): ExpressionSpecification => ['match', ['get', 'class'], classes, true, false]
const width = (base: number, z20: number): ExpressionSpecification => ['interpolate', ['exponential', 1.6], ['zoom'], 8, base * 0.25, 13, base, 20, z20]

export function viceStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'SIDEQUEST Vice Night',
    glyphs: BUNDLED ? 'sqmap://fonts/{fontstack}/{range}' : GLYPHS_URL,
    sources: {
      omt: BUNDLED
        ? { type: 'vector', tiles: ['sqmap://tiles/{z}/{x}/{y}'], minzoom: 0, maxzoom: 13, attribution: ATTRIBUTION }
        : { type: 'vector', url: TILES_URL, attribution: ATTRIBUTION },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#17151f' } },
      {
        id: 'landuse-res',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landuse',
        filter: roadClass(['residential', 'suburb', 'neighbourhood']),
        paint: { 'fill-color': '#1b1925' },
      },
      {
        id: 'park',
        type: 'fill',
        source: 'omt',
        'source-layer': 'park',
        paint: { 'fill-color': '#1a2a28', 'fill-opacity': 0.9 },
      },
      {
        id: 'landcover-green',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landcover',
        filter: roadClass(['grass', 'wood', 'forest', 'farmland', 'wetland']),
        paint: { 'fill-color': '#182624', 'fill-opacity': 0.75 },
      },
      {
        id: 'landcover-sand',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landcover',
        filter: roadClass(['sand', 'beach']),
        paint: { 'fill-color': '#2c2430', 'fill-opacity': 0.8 },
      },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#1f1b3a' } },
      {
        id: 'water-edge',
        type: 'line',
        source: 'omt',
        'source-layer': 'water',
        paint: { 'line-color': '#A18AFF', 'line-opacity': 0.25, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.3, 16, 1.4], 'line-blur': 1 },
      },
      {
        id: 'waterway',
        type: 'line',
        source: 'omt',
        'source-layer': 'waterway',
        paint: { 'line-color': '#2a2550', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 16, 3] },
      },
      {
        id: 'aeroway',
        type: 'fill',
        source: 'omt',
        'source-layer': 'aeroway',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': '#211e2c' },
      },
      {
        id: 'boundary',
        type: 'line',
        source: 'omt',
        'source-layer': 'boundary',
        filter: ['<=', ['get', 'admin_level'], 4],
        paint: { 'line-color': '#A18AFF', 'line-opacity': 0.3, 'line-dasharray': [3, 2], 'line-width': 1 },
      },
      // roads – casings then fills, glowing arteries like a game map
      {
        id: 'road-minor',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['minor', 'service', 'track']),
        minzoom: 12,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#2e2a3d', 'line-width': width(1.2, 14) },
      },
      {
        id: 'road-path',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['path']),
        minzoom: 14,
        paint: { 'line-color': '#3a3450', 'line-width': 1, 'line-dasharray': [2, 2] },
      },
      {
        id: 'rail',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['rail', 'transit']),
        minzoom: 11,
        paint: { 'line-color': '#3d3852', 'line-width': 1.2, 'line-dasharray': [4, 3] },
      },
      {
        id: 'road-secondary',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['secondary', 'tertiary']),
        minzoom: 9,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#4a4364', 'line-width': width(1.6, 20) },
      },
      {
        id: 'road-primary-glow',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['primary', 'trunk']),
        minzoom: 7,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#F498C3', 'line-opacity': 0.18, 'line-blur': 4, 'line-width': width(6, 40) },
      },
      {
        id: 'road-primary',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['primary', 'trunk']),
        minzoom: 7,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#b9789d', 'line-width': width(2, 22) },
      },
      {
        id: 'road-motorway-glow',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['motorway']),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#FFAD76', 'line-opacity': 0.22, 'line-blur': 5, 'line-width': width(7, 46) },
      },
      {
        id: 'road-motorway',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        filter: roadClass(['motorway']),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#e89a6a', 'line-width': width(2.4, 24) },
      },
      {
        id: 'building',
        type: 'fill-extrusion',
        source: 'omt',
        'source-layer': 'building',
        minzoom: 14,
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#211e2d', 40, '#2b2640', 120, '#352e52'],
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['coalesce', ['get', 'render_height'], 8]],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.85,
        },
      },
      {
        id: 'water-name',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'water_name',
        layout: { 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.1 },
        paint: { 'text-color': '#7d6fc0', 'text-halo-color': '#17151f', 'text-halo-width': 1 },
      },
      {
        id: 'road-name',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'transportation_name',
        minzoom: 14,
        layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-letter-spacing': 0.04 },
        paint: { 'text-color': '#8f88a6', 'text-halo-color': '#17151f', 'text-halo-width': 1.2 },
      },
      {
        id: 'place-minor',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        filter: roadClass(['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet']),
        minzoom: 11,
        layout: {
          'text-field': ['upcase', name],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 15, 13],
          'text-letter-spacing': 0.18,
          'text-max-width': 8,
        },
        paint: { 'text-color': '#a7a1b5', 'text-opacity': 0.75, 'text-halo-color': '#17151f', 'text-halo-width': 1.5 },
      },
      {
        id: 'place-city',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        filter: roadClass(['city', 'town']),
        layout: {
          'text-field': ['upcase', name],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 5, 11, 12, 20],
          'text-letter-spacing': 0.22,
          'text-max-width': 8,
        },
        paint: { 'text-color': '#F3EFEF', 'text-halo-color': '#F498C3', 'text-halo-width': 0.6, 'text-halo-blur': 2 },
      },
    ],
  }
}
