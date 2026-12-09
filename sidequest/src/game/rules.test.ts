import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG as C } from './config'
import {
  applySelfCap,
  baseRewards,
  clampDifficulty,
  distanceM,
  duoRankForLevel,
  gpsCheck,
  levelForXp,
  levelProgress,
  localDate,
  questState,
  rankForLevel,
  weekStart,
  xpForNextLevel,
} from './rules'

describe('reward table (spec)', () => {
  it('matches every difficulty', () => {
    expect(baseRewards('mini', { withBond: true })).toEqual({ xp: 20, credits: 10, bond: 2 })
    expect(baseRewards('easy', { withBond: true })).toEqual({ xp: 50, credits: 25, bond: 5 })
    expect(baseRewards('normal', { withBond: true })).toEqual({ xp: 100, credits: 50, bond: 10 })
    expect(baseRewards('hard', { withBond: true })).toEqual({ xp: 200, credits: 100, bond: 20 })
    expect(baseRewards('epic', { withBond: true })).toEqual({ xp: 400, credits: 200, bond: 40 })
    expect(baseRewards('legendary', { withBond: true })).toEqual({ xp: 750, credits: 375, bond: 75 })
  })
  it('no bond solo, ×1.5 bond in co-op', () => {
    expect(baseRewards('easy', { withBond: false }).bond).toBe(0)
    expect(baseRewards('hard', { withBond: true, coop: true }).bond).toBe(30)
  })
})

describe('levels & ranks', () => {
  it('level curve', () => {
    expect(levelForXp(0)).toBe(1)
    expect(levelForXp(xpForNextLevel(1) - 1)).toBe(1)
    expect(levelForXp(xpForNextLevel(1))).toBe(2)
    expect(xpForNextLevel(2)).toBeGreaterThan(xpForNextLevel(1))
    expect(levelProgress(150)).toMatchObject({ level: 2, into: 50 })
  })
  it('ranks', () => {
    expect(rankForLevel(1)).toBe('Rookie')
    expect(rankForLevel(12)).toBe('Rising Star')
    expect(rankForLevel(99)).toBe('Main Character')
    expect(duoRankForLevel(6)).toBe('Partners in Crime')
  })
})

describe('anti-farming', () => {
  it('self cap clips xp and credits proportionally', () => {
    expect(applySelfCap(200, 100, 500)).toEqual({ xp: 100, credits: 50, capped: true })
    expect(applySelfCap(200, 100, 0)).toEqual({ xp: 200, credits: 100, capped: false })
    expect(applySelfCap(50, 25, C.caps.selfXpPerDay)).toEqual({ xp: 0, credits: 0, capped: true })
  })
  it('self missions cannot exceed max difficulty', () => {
    expect(clampDifficulty('legendary', C.caps.maxSelfDifficulty)).toBe('hard')
    expect(clampDifficulty('easy', C.caps.maxSelfDifficulty)).toBe('easy')
  })
})

describe('gps check-in', () => {
  it('distance + accuracy tolerance (capped)', () => {
    const d = distanceM(52.52, 13.405, 52.5209, 13.405)
    expect(d).toBeGreaterThan(95)
    expect(d).toBeLessThan(105)
    expect(gpsCheck(90, 100, 10)).toBe(true)
    expect(gpsCheck(140, 100, 45)).toBe(true)
    expect(gpsCheck(160, 100, 500)).toBe(false)
  })
})

describe('recurring quests', () => {
  it('local date respects the time zone', () => {
    expect(localDate(new Date('2026-12-09T23:30:00Z'), 'Europe/Berlin')).toBe('2026-12-10')
    expect(weekStart('2026-12-09')).toBe('2026-12-07')
  })
  it('daily: once per day', () => {
    const q = { frequency: 'daily', weekdays: [], timesPerWeek: 1, completions: [{ date: '2026-12-08' }] } as never
    expect(questState(q, '2026-12-09').canComplete).toBe(true)
    const done = { frequency: 'daily', weekdays: [], timesPerWeek: 1, completions: [{ date: '2026-12-09' }] } as never
    expect(questState(done, '2026-12-09').canComplete).toBe(false)
  })
  it('flex: n times per week', () => {
    const q = { frequency: 'flex', weekdays: [], timesPerWeek: 2, completions: [{ date: '2026-12-07' }, { date: '2026-12-08' }] } as never
    expect(questState(q, '2026-12-09').canComplete).toBe(false)
    expect(questState(q, '2026-12-14').canComplete).toBe(true)
  })
})
