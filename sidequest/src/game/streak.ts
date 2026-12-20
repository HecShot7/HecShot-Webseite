/**
 * The activity streak: consecutive days with at least one real completion (a finished mission
 * or a ticked recurring quest). Display only – it pays nothing, so it needs no server check.
 */
import type { Snapshot } from '../lib/types'
import { localDate } from './rules'

export interface Streak {
  /** days in a row up to today (or up to yesterday while today is still open) */
  days: number
  /** today already counts */
  today: boolean
  /** the last seven days, oldest first: was there activity? */
  week: boolean[]
  /** longest run in the data we have */
  best: number
}

const DAY = 86_400_000
const shift = (ymd: string, n: number) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10)

export function activeDays(s: Pick<Snapshot, 'me' | 'missions' | 'quests' | 'settings'>): Set<string> {
  const tz = s.settings?.timezone
  const days = new Set<string>()
  for (const m of s.missions)
    for (const a of m.assignments) if (a.assigneeId === s.me.id && a.status === 'completed' && a.completedAt) days.add(localDate(new Date(a.completedAt), tz))
  for (const q of s.quests) if (q.ownerId === s.me.id) for (const c of q.completions) days.add(c.date)
  return days
}

export function streakOf(days: Set<string>, today: string): Streak {
  const done = days.has(today)
  let d = done ? today : shift(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = shift(d, -1)
  }
  const week = Array.from({ length: 7 }, (_, i) => days.has(shift(today, i - 6)))
  let best = 0
  for (const x of days) {
    if (days.has(shift(x, -1))) continue
    let k = 0
    while (days.has(shift(x, k))) k++
    best = Math.max(best, k)
  }
  return { days: n, today: done, week, best }
}

export const streak = (s: Pick<Snapshot, 'me' | 'missions' | 'quests' | 'settings'>, now = new Date()) =>
  streakOf(activeDays(s), localDate(now, s.settings?.timezone))
