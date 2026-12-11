import { prefs } from './prefs'

const nf = new Intl.NumberFormat('de-DE')
export const num = (n: number) => nf.format(n)

export function distance(m: number) {
  if (prefs().units === 'mi') {
    const ft = m * 3.28084
    if (ft < 1000) return `${Math.round(ft / 10) * 10} ft`
    return `${(m / 1609.344).toFixed(m < 16093 ? 1 : 0).replace('.', ',')} mi`
  }
  if (m < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`
}

export function timeAgo(iso: string) {
  const s = (Date.now() - Date.parse(iso)) / 1000
  if (s < 60) return 'gerade eben'
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`
  if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`
  if (s < 7 * 86400) return `vor ${Math.floor(s / 86400)} T.`
  return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(prefs().clock24 ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: !prefs().clock24 })
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: !prefs().clock24 })
}

export function until(iso: string) {
  const s = (Date.parse(iso) - Date.now()) / 1000
  if (s <= 0) return 'abgelaufen'
  if (s < 3600) return `noch ${Math.ceil(s / 60)} Min.`
  if (s < 86400) return `noch ${Math.floor(s / 3600)} Std.`
  return `noch ${Math.floor(s / 86400)} T.`
}

export function euro(n: number) {
  return n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 })
}

/** datetime-local value from ISO and back */
export const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null)

export function inQuietHours(start: string | null, end: string | null, d = new Date()) {
  if (!start || !end) return false
  const mins = d.getHours() * 60 + d.getMinutes()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const s = sh * 60 + sm
  const e = eh * 60 + em
  return s <= e ? mins >= s && mins < e : mins >= s || mins < e
}
