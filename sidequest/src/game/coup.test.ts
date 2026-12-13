import { describe, expect, it } from 'vitest'
import sql from '../../supabase/migrations/20261218000000_crew_coup.sql?raw'
import { addDays, coupName, coupTerms, weekStart } from './coup'

describe('crew coup', () => {
  it('terms match coup_terms() in SQL', () => {
    const m = sql.match(/'goal', (\d+) \+ (\d+) \* least\(p_crew, (\d+)\),\s*'xp', (\d+) \+ (\d+) \* least\(p_crew, \d+\),\s*'credits', (\d+) \+ (\d+) \* least\(p_crew, \d+\)/)!
    const [g0, g1, cap, x0, x1, c0, c1] = m.slice(1).map(Number)
    for (const crew of [0, 1, 3, 5, 9]) {
      const c = Math.min(crew, cap)
      expect(coupTerms(crew)).toEqual({ goal: g0 + g1 * c, xp: x0 + x1 * c, credits: c0 + c1 * c })
    }
  })
  it('weeks start on Monday', () => {
    expect(weekStart('2026-12-13')).toBe('2026-12-07') // Sunday
    expect(weekStart('2026-12-14')).toBe('2026-12-14') // Monday
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
    expect(coupName('2026-12-07').name).not.toBe(coupName('2026-12-14').name)
  })
})
