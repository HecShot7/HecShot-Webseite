import { useSyncExternalStore } from 'react'

/**
 * Device preferences: how SIDEQUEST looks and behaves on this device.
 * They stay in this browser (localStorage) – nothing here is sent to a server.
 * Account settings that others are affected by (notifications, privacy) live in UserSettings.
 */
export interface Prefs {
  accent: AccentId
  textSize: 'sm' | 'md' | 'lg' | 'xl'
  contrast: boolean
  glow: boolean
  atmosphere: boolean
  startScreen: 'world' | 'quests' | 'phone' | 'crew' | 'player'
  units: 'km' | 'mi'
  clock24: boolean
  volume: number
  confirmComplete: boolean
  celebration: 'full' | 'short'
  showCaps: boolean
  mapPitch: boolean
  mapRotate: boolean
  mapLabels: boolean
  mapBuildings: boolean
  mapBrightness: number
  autoHotspots: boolean
  boardSolo: boolean
}

export type AccentId = 'pink' | 'violet' | 'sunset' | 'mint' | 'gold' | 'cyan'
export const ACCENTS: { id: AccentId; label: string; color: string }[] = [
  { id: 'pink', label: 'Vice Pink', color: '#F498C3' },
  { id: 'violet', label: 'Neon Violet', color: '#A18AFF' },
  { id: 'sunset', label: 'Sunset', color: '#FFAD76' },
  { id: 'mint', label: 'Mint', color: '#80D5AF' },
  { id: 'gold', label: 'Gold', color: '#F2CE83' },
  { id: 'cyan', label: 'Ocean', color: '#5FD3E8' },
]

export const DEFAULT_PREFS: Prefs = {
  accent: 'pink',
  textSize: 'md',
  contrast: false,
  glow: true,
  atmosphere: true,
  startScreen: 'world',
  units: 'km',
  clock24: true,
  volume: 0.8,
  confirmComplete: false,
  celebration: 'full',
  showCaps: true,
  mapPitch: true,
  mapRotate: true,
  mapLabels: true,
  mapBuildings: true,
  mapBrightness: 1,
  autoHotspots: false,
  boardSolo: false,
}

const KEY = 'sq-prefs-v1'
let current: Prefs = load()
const listeners = new Set<() => void>()

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const out = { ...DEFAULT_PREFS }
    for (const k of Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]) {
      if (typeof raw[k] === typeof DEFAULT_PREFS[k]) (out as Record<string, unknown>)[k] = raw[k]
    }
    return out
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export const prefs = () => current

export function setPrefs(patch: Partial<Prefs>) {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* private mode – keep in memory */
  }
  applyPrefs()
  listeners.forEach((l) => l())
}

export function resetPrefs() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  current = { ...DEFAULT_PREFS }
  applyPrefs()
  listeners.forEach((l) => l())
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

const TEXT_SIZE = { sm: '14px', md: '16px', lg: '17.5px', xl: '19px' }

/** writes the visual preferences onto <html> */
export function applyPrefs() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const accent = ACCENTS.find((a) => a.id === current.accent) ?? ACCENTS[0]
  root.style.setProperty('--color-pink', accent.color)
  root.style.fontSize = TEXT_SIZE[current.textSize]
  root.classList.toggle('hi-contrast', current.contrast)
  root.classList.toggle('no-glow', !current.glow)
  root.classList.toggle('no-atmo', !current.atmosphere)
}
