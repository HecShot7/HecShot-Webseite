import { describe, expect, it } from 'vitest'
import sql from '../../supabase/migrations/20261213000000_achievements.sql?raw'
import { ACHIEVEMENTS, EMPTY_STATS, METRICS, progressOf, reached } from './achievements'
import { P } from '../components/Icon'
import { DEFAULT_CONFIG } from './config'

describe('achievements', () => {
  it('ids and titles are unique, icons exist, rewards are sane', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    const titles = ACHIEVEMENTS.flatMap((a) => (a.title ? [a.title] : []))
    expect(new Set(titles).size).toBe(titles.length)
    for (const a of ACHIEVEMENTS) {
      expect(P[a.icon], a.icon).toBeTruthy()
      expect(METRICS).toContain(a.metric)
      expect(a.credits).toBeGreaterThan(0)
      expect(a.credits).toBeLessThanOrEqual(1000)
      if (a.title) expect(a.title.length).toBeLessThanOrEqual(24)
    }
  })
  it('names and titles never clash with level or duo ranks', () => {
    const ranks = new Set([...DEFAULT_CONFIG.ranks, ...DEFAULT_CONFIG.duoRanks].map((r) => r.name.toLowerCase()))
    for (const a of ACHIEVEMENTS) {
      expect(ranks.has(a.name.toLowerCase()), a.name).toBe(false)
      if (a.title) expect(ranks.has(a.title.toLowerCase()), a.title).toBe(false)
    }
  })
  it('SQL seed matches the TypeScript catalog exactly', () => {
    const rows = [...sql.matchAll(/\('([^']+)', '((?:[^']|'')*)', '((?:[^']|'')*)', '(\w+)', (\d+), '(\w+)', (\d+), (null|'(?:[^']|'')*'), \d+\)/g)].map((m) => ({
      id: m[1], name: m[2].replace(/''/g, "'"), description: m[3].replace(/''/g, "'"), metric: m[4], goal: +m[5], tier: m[6], credits: +m[7],
      title: m[8] === 'null' ? undefined : m[8].slice(1, -1).replace(/''/g, "'"),
    }))
    expect(rows).toEqual(ACHIEVEMENTS.map(({ id, name, description, metric, goal, tier, credits, title }) => ({ id, name, description, metric, goal, tier, credits, title })))
  })
  it('reached and progress follow the stats', () => {
    expect(reached(EMPTY_STATS)).toEqual([])
    const ids = reached({ ...EMPTY_STATS, missions: 10, level: 5 }).map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(['first-job', 'hustler', 'lvl-5']))
    expect(ids).not.toContain('professional')
    const pro = ACHIEVEMENTS.find((a) => a.id === 'professional')!
    expect(progressOf(pro, { ...EMPTY_STATS, missions: 30 })).toEqual({ have: 25, goal: 25, ratio: 1 })
  })
})
