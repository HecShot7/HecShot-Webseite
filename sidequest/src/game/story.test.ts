import { describe, expect, it } from 'vitest'
import sql from '../../supabase/migrations/20261217000000_story.sql?raw'
import { EMPTY_STATS, METRICS } from './achievements'
import { ACTS, actReady, currentAct } from './story'

describe('story', () => {
  it('SQL seed matches the TypeScript acts exactly', () => {
    const rows = [...sql.matchAll(/\((\d+), '([^']+)', '(\[[^']*\])', (\d+), (\d+)\)/g)].map((m) => ({
      n: +m[1], title: m[2], goals: JSON.parse(m[3]), xp: +m[4], credits: +m[5],
    }))
    expect(rows).toEqual(ACTS.map((a) => ({ n: a.n, title: a.title, goals: a.goals.map((g) => ({ metric: g.metric, goal: g.goal })), xp: a.xp, credits: a.credits })))
  })
  it('acts are numbered 1…n, use server metrics and get harder', () => {
    ACTS.forEach((a, i) => {
      expect(a.n).toBe(i + 1)
      expect(a.goals.length).toBeGreaterThan(0)
      for (const g of a.goals) expect(METRICS).toContain(g.metric)
      if (i) expect(a.xp).toBeGreaterThan(ACTS[i - 1].xp)
    })
  })
  it('readiness and current act', () => {
    expect(actReady(ACTS[0], EMPTY_STATS)).toBe(false)
    expect(actReady(ACTS[0], { ...EMPTY_STATS, missions: 1, explored: 1, crew: 1 })).toBe(true)
    expect(currentAct([])?.n).toBe(1)
    expect(currentAct([1, 2])?.n).toBe(3)
    expect(currentAct(ACTS.map((a) => a.n))).toBeNull()
  })
})
