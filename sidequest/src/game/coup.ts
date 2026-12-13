/**
 * Weekly crew coup: one shared goal per week for the player and their crew.
 * Progress = rewarded mission completions (daily caps apply) by the player or anyone
 * in their crew, Monday–Sunday. Claimed once per week by everyone who contributed.
 *
 * Mirrors coup_terms() in supabase/migrations/20261218000000_crew_coup.sql (checked by coup.test.ts).
 */

export interface CoupState {
  /** Monday of the current week, YYYY-MM-DD */
  week: string
  endsAt: string
  crew: number
  goal: number
  total: number
  mine: number
  xp: number
  credits: number
  claimed: boolean
}

export function coupTerms(crew: number) {
  const c = Math.min(crew, 5)
  return { goal: 4 + 3 * c, xp: 60 + 20 * c, credits: 80 + 30 * c }
}

/** flavour: each week gets a codename */
const NAMES = [
  { name: 'Nachtschicht', line: 'Die Stadt schläft. Ihr nicht.' },
  { name: 'Goldene Stunde', line: 'Jeder Job zählt, bevor die Sonne untergeht.' },
  { name: 'Neon Run', line: 'Schnell, sauber, zusammen.' },
  { name: 'Hafenjob', line: 'Großes Ding. Braucht die ganze Crew.' },
  { name: 'Skyline', line: 'Von ganz unten nach ganz oben.' },
  { name: 'Kettenreaktion', line: 'Einer fängt an, alle ziehen mit.' },
  { name: 'Stille Wasser', line: 'Kein Lärm. Nur Ergebnisse.' },
]
export function coupName(week: string) {
  const n = Math.floor(Date.parse(week + 'T00:00:00Z') / (7 * 864e5))
  return NAMES[((n % NAMES.length) + NAMES.length) % NAMES.length]
}

/** Monday (YYYY-MM-DD) of the week that contains the local date `day` */
export function weekStart(day: string) {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}
export function addDays(day: string, n: number) {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
