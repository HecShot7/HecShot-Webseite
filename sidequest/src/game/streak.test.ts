import { describe, expect, it } from 'vitest'
import { streakOf } from './streak'

describe('streak', () => {
  it('counts consecutive days ending today', () => {
    const s = streakOf(new Set(['2026-12-18', '2026-12-19', '2026-12-20']), '2026-12-20')
    expect(s).toMatchObject({ days: 3, today: true, best: 3 })
    expect(s.week).toEqual([false, false, false, false, true, true, true])
  })
  it('stays alive until today is over', () => {
    expect(streakOf(new Set(['2026-12-18', '2026-12-19']), '2026-12-20')).toMatchObject({ days: 2, today: false })
  })
  it('breaks after a missed day but remembers the best run', () => {
    expect(streakOf(new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-18']), '2026-12-20')).toMatchObject({ days: 0, best: 3 })
  })
  it('crosses month ends', () => {
    expect(streakOf(new Set(['2026-11-30', '2026-12-01']), '2026-12-01').days).toBe(2)
  })
})
