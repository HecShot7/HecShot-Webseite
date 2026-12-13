// Economy guard rails: simulates three kinds of players for half a year with the
// real reward table and daily caps, and checks the pacing against the shop.
// If a change to rewards, caps, curves or prices breaks one of these, the game
// got too grindy or too generous – adjust deliberately (see docs/ECONOMY.md).
import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG as C, type Difficulty } from './config'
import { levelForXp } from './rules'
import { ITEMS } from './wardrobe'

type Day = { self: Difficulty[]; quests: Difficulty[]; peer: Difficulty[] }
export const PLAYERS: Record<'casual' | 'active' | 'grinder', (day: number) => Day> = {
  // one small mission and two habits a day, a mission from a friend each week
  casual: (d) => ({ self: ['easy'], quests: ['mini', 'easy'], peer: d % 7 === 0 ? ['normal'] : [] }),
  // two missions and four habits a day, a friend's mission every other day
  active: (d) => ({ self: ['easy', 'normal'], quests: ['easy', 'easy', 'mini', 'normal'], peer: d % 2 === 0 ? ['normal'] : [] }),
  // everything the caps allow, every single day
  grinder: () => ({ self: ['hard', 'hard', 'hard', 'normal', 'normal'], quests: Array(12).fill('normal'), peer: ['hard', 'normal'] }),
}

export function simulate(plan: (day: number) => Day, days: number) {
  let xp = 50 // tutorial
  let credits = 0
  const log: { day: number; xp: number; credits: number; level: number }[] = []
  for (let d = 1; d <= days; d++) {
    const p = plan(d)
    let selfXp = 0
    const own = [...p.self.slice(0, C.caps.selfMissionsPerDay), ...p.quests.slice(0, C.caps.questsPerDay)]
    for (const df of own) {
      const r = C.rewards[df]
      const gx = Math.min(r.xp, Math.max(0, C.caps.selfXpPerDay - selfXp))
      selfXp += gx
      xp += gx
      credits += Math.round((r.credits * gx) / r.xp)
    }
    for (const df of p.peer) {
      xp += C.rewards[df].xp
      credits += C.rewards[df].credits
    }
    log.push({ day: d, xp, credits, level: levelForXp(xp) })
  }
  return log
}

const paid = ITEMS.filter((i) => i.price > 0)
const shopTotal = paid.reduce((s, i) => s + i.price, 0)
const cheapest = Math.min(...paid.map((i) => i.price))
const at = (log: ReturnType<typeof simulate>, day: number) => log[day - 1]

describe('economy pacing', () => {
  const casual = simulate(PLAYERS.casual, 180)
  const active = simulate(PLAYERS.active, 180)
  const grinder = simulate(PLAYERS.grinder, 180)

  it('a casual player buys something in the first week', () => {
    expect(at(casual, 7).credits).toBeGreaterThanOrEqual(cheapest * 3)
  })
  it('a casual player reaches the second rank within two weeks', () => {
    expect(at(casual, 14).level).toBeGreaterThanOrEqual(C.ranks[1].minLevel)
  })
  it('nobody owns the whole shop within two months', () => {
    expect(at(grinder, 60).credits).toBeLessThan(shopTotal)
  })
  it('an active player can own most of the shop within half a year', () => {
    expect(at(active, 180).credits).toBeGreaterThan(shopTotal * 0.6)
  })
  it('the top ranks stay long-term goals', () => {
    expect(at(grinder, 60).level).toBeLessThan(30)
    expect(at(active, 180).level).toBeLessThan(50)
  })
  it('the daily caps bound even a grinder', () => {
    const perDay = at(grinder, 31).xp - at(grinder, 30).xp
    expect(perDay).toBeLessThanOrEqual(C.caps.selfXpPerDay + 2 * C.rewards.hard.xp)
  })
})
