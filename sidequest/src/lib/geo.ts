import { useEffect, useState } from 'react'

/**
 * Location is only read while the map is visible and only after the player
 * opted in. There is no background tracking and nothing is uploaded – except
 * an explicit one-time check-in or a location message the player sends.
 */
const CONSENT_KEY = 'sq-location-consent'

export interface Pos {
  lat: number
  lng: number
  accuracy: number
  at: number
}

export const hasLocationConsent = () => localStorage.getItem(CONSENT_KEY) === '1'
export const setLocationConsent = (v: boolean) => (v ? localStorage.setItem(CONSENT_KEY, '1') : localStorage.removeItem(CONSENT_KEY))

export function geoErrorText(e: GeolocationPositionError | Error) {
  if ('code' in e) {
    if (e.code === 1) return 'Standortfreigabe verweigert. Du kannst sie in den Browser-Einstellungen erlauben.'
    if (e.code === 2) return 'Standort nicht verfügbar – GPS-Signal zu schwach.'
    if (e.code === 3) return 'Standortabfrage hat zu lange gedauert.'
  }
  return e.message
}

/** live position while `active`; stops watching when inactive or the app is hidden */
export function usePosition(active: boolean) {
  const [pos, setPos] = useState<Pos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState(document.visibilityState === 'visible')

  useEffect(() => {
    const v = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', v)
    return () => document.removeEventListener('visibilitychange', v)
  }, [])

  useEffect(() => {
    if (!active || !visible || !('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setError(null)
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp })
      },
      (e) => setError(geoErrorText(e)),
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [active, visible])

  return { pos, error }
}

/** one fresh, high-accuracy fix (for GPS check-ins) */
export function currentPosition(): Promise<Pos> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Dieses Gerät unterstützt keine Standortabfrage.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp }),
      (e) => reject(new Error(geoErrorText(e))),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    )
  })
}

export interface GeoResult {
  name: string
  detail: string
  lat: number
  lng: number
}

import { osmLookup } from './osm'

const GEOCODER = import.meta.env.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org'

/** Address / place search (Nominatim, OSM). Only fired on explicit submit – no autocomplete, per usage policy. */
export async function geocode(q: string, near?: { lat: number; lng: number }): Promise<GeoResult[]> {
  const params = new URLSearchParams({ q, format: 'jsonv2', limit: '7', 'accept-language': 'de', addressdetails: '0' })
  if (near) {
    const d = 0.6
    params.set('viewbox', `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`)
  }
  const data = await osmLookup<{ display_name: string; name?: string; lat: string; lon: string }[]>(
    'search',
    near ? { q, lat: near.lat.toFixed(3), lng: near.lng.toFixed(3) } : { q },
    async () => {
      const res = await fetch(`${GEOCODER}/search?${params}`, { headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error('Suche gerade nicht verfügbar')
      return res.json()
    },
  )
  return data.map((d) => {
    const parts = d.display_name.split(', ')
    return { name: d.name || parts[0], detail: parts.slice(d.name ? 1 : 1, 4).join(', '), lat: Number(d.lat), lng: Number(d.lon) }
  })
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const d = await osmLookup<{ name?: string; display_name?: string } | null>('reverse', { lat: lat.toFixed(5), lng: lng.toFixed(5) }, async () => {
      const res = await fetch(`${GEOCODER}/reverse?format=jsonv2&zoom=17&accept-language=de&lat=${lat}&lon=${lng}`)
      return res.ok ? res.json() : null
    })
    if (!d) return null
    return d.name || d.display_name?.split(', ').slice(0, 2).join(', ') || null
  } catch {
    return null
  }
}

export function navLinks(lat: number, lng: number) {
  return [
    { label: 'Google Maps', href: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` },
    { label: 'Apple Karten', href: `https://maps.apple.com/?daddr=${lat},${lng}` },
    { label: 'OpenStreetMap', href: `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lng}#map=16/${lat}/${lng}` },
    { label: 'Andere App (geo:)', href: `geo:${lat},${lng}?q=${lat},${lng}` },
  ]
}
