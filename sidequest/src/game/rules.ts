import { DIFFICULTIES, DEFAULT_CONFIG, type Difficulty, type GameConfig } from './config'
import type { RecurringQuest } from '../lib/types'

export function xpForNextLevel(level: number, cfg: GameConfig = DEFAULT_CONFIG): number {
  return Math.round(cfg.levelCurve.base * Math.pow(level, cfg.levelCurve.exponent))
}

function progressOnCurve(total: number, curve: { base: number; exponent: number }, cap = 999) {
  let level = 1
  let rest = Math.max(0, Math.floor(total))
  while (level < cap) {
    const need = Math.round(curve.base * Math.pow(level, curve.exponent))
    if (rest < need) return { level, into: rest, need }
    rest -= need
    level++
  }
  return { level, into: 0, need: 1 }
}

/** level, xp into the current level and xp needed for the next level */
export function levelProgress(xpTotal: number, cfg: GameConfig = DEFAULT_CONFIG) {
  return progressOnCurve(xpTotal, cfg.levelCurve)
}
export function levelForXp(xpTotal: number, cfg: GameConfig = DEFAULT_CONFIG) {
  return levelProgress(xpTotal, cfg).level
}
export function duoProgress(bond: number, cfg: GameConfig = DEFAULT_CONFIG) {
  return progressOnCurve(bond, cfg.bondCurve)
}
export function skillProgress(xp: number, cfg: GameConfig = DEFAULT_CONFIG) {
  return progressOnCurve(xp, cfg.skillCurve, 99)
}

function rankFrom(list: { minLevel: number; name: string }[], level: number) {
  let name = list[0].name
  for (const r of list) if (level >= r.minLevel) name = r.name
  return name
}
export const rankForLevel = (level: number, cfg: GameConfig = DEFAULT_CONFIG) => rankFrom(cfg.ranks, level)
export const duoRankForLevel = (level: number, cfg: GameConfig = DEFAULT_CONFIG) => rankFrom(cfg.duoRanks, level)

export function nextRank(level: number, cfg: GameConfig = DEFAULT_CONFIG) {
  return cfg.ranks.find((r) => r.minLevel > level) ?? null
}

export const difficultyIndex = (d: Difficulty) => DIFFICULTIES.indexOf(d)

/** Rewards for a mission – always derived from difficulty, never from user input. */
export function baseRewards(difficulty: Difficulty, opts: { withBond: boolean; coop?: boolean }, cfg: GameConfig = DEFAULT_CONFIG) {
  const r = cfg.rewards[difficulty]
  const bond = opts.withBond ? Math.round(r.bond * (opts.coop ? cfg.coopBondMultiplier : 1)) : 0
  return { xp: r.xp, credits: r.credits, bond }
}

/** Applies the daily cap for self-created content. Returns the granted amounts. */
export function applySelfCap(xp: number, credits: number, selfXpToday: number, cfg: GameConfig = DEFAULT_CONFIG) {
  const room = Math.max(0, cfg.caps.selfXpPerDay - selfXpToday)
  if (xp <= room) return { xp, credits, capped: false }
  const ratio = xp === 0 ? 0 : room / xp
  return { xp: room, credits: Math.floor(credits * ratio), capped: true }
}

/** Great-circle distance in metres. */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** GPS check-in passes when inside radius, tolerating poor accuracy up to a bonus. */
export function gpsCheck(distance: number, radius: number, accuracy: number, cfg: GameConfig = DEFAULT_CONFIG) {
  const tolerance = Math.min(Math.max(0, accuracy), cfg.gps.maxAccuracyBonus)
  return distance <= radius + tolerance
}

// ---------- dates & recurring quests ----------

/** YYYY-MM-DD of a date in the given IANA time zone */
export function localDate(d: Date = new Date(), timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

function parseDay(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
/** ISO weekday 1 (Mo) … 7 (So) */
export function isoWeekday(day: string) {
  const w = parseDay(day).getUTCDay()
  return w === 0 ? 7 : w
}
/** Monday of the ISO week of `day` (YYYY-MM-DD) */
export function weekStart(day: string) {
  const d = parseDay(day)
  d.setUTCDate(d.getUTCDate() - (isoWeekday(day) - 1))
  return d.toISOString().slice(0, 10)
}
export const monthKey = (day: string) => day.slice(0, 7)

export interface QuestState {
  doneToday: boolean
  /** completions counted in the current period */
  periodCount: number
  /** how many completions the period allows */
  periodTarget: number
  canComplete: boolean
  /** day is one of the planned weekdays (for 'weekdays' quests) */
  plannedToday: boolean
  label: string
}

/** Pure availability check – mirrors public.quest_can_complete() in SQL. */
export function questState(q: Pick<RecurringQuest, 'frequency' | 'weekdays' | 'timesPerWeek' | 'completions'>, today: string): QuestState {
  const dates = q.completions.map((c) => c.date)
  const doneToday = dates.includes(today)
  const wk = weekStart(today)
  const inWeek = dates.filter((d) => d >= wk && d <= today).length
  switch (q.frequency) {
    case 'daily':
      return { doneToday, periodCount: doneToday ? 1 : 0, periodTarget: 1, canComplete: !doneToday, plannedToday: true, label: 'Täglich' }
    case 'weekdays': {
      const planned = q.weekdays.includes(isoWeekday(today))
      return { doneToday, periodCount: inWeek, periodTarget: q.weekdays.length, canComplete: !doneToday, plannedToday: planned, label: weekdayLabel(q.weekdays) }
    }
    case 'weekly':
      return { doneToday, periodCount: inWeek, periodTarget: 1, canComplete: inWeek < 1, plannedToday: true, label: 'Wöchentlich' }
    case 'flex':
      return {
        doneToday,
        periodCount: inWeek,
        periodTarget: q.timesPerWeek,
        canComplete: !doneToday && inWeek < q.timesPerWeek,
        plannedToday: true,
        label: `${q.timesPerWeek}× pro Woche`,
      }
    case 'monthly': {
      const m = dates.filter((d) => monthKey(d) === monthKey(today)).length
      return { doneToday, periodCount: m, periodTarget: 1, canComplete: m < 1, plannedToday: true, label: 'Monatlich' }
    }
  }
}

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
export function weekdayLabel(days: number[]) {
  if (days.length === 7) return 'Täglich'
  return [...days].sort().map((d) => WD[d - 1]).join(' · ')
}

export function clampDifficulty(d: Difficulty, max: Difficulty): Difficulty {
  return difficultyIndex(d) > difficultyIndex(max) ? max : d
}
