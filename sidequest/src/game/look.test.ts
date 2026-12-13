import { describe, expect, it } from 'vitest'
import sql from '../../supabase/migrations/20261219000000_look_sex.sql?raw'
import { DEFAULT_LOOK, FATHERS, heritageSkin, MOTHERS, normalizeLook, PARENTS, randomLook, resolveLook, SLIDER_KEYS } from './look'
import { ITEM } from './wardrobe'

describe('look', () => {
  it('SQL validator knows exactly the TypeScript sliders and parent range', () => {
    const list = sql.match(/when x\.key in \(([^)]+)\) then \(x\.value\)::numeric not between -1 and 1/)![1]
    expect([...list.matchAll(/'(\w+)'/g)].map((m) => m[1])).toEqual(SLIDER_KEYS)
    expect(sql).toContain(`not between 0 and ${PARENTS.length - 1}`)
  })
  it('normalizes junk, clamps and rounds', () => {
    expect(normalizeLook(null)).toEqual(DEFAULT_LOOK)
    const l = normalizeLook({ mum: 99, dad: -3, mix: 1.7, jawWidth: 4, chin: -0.123456, evil: 'x', height: 'tall' })
    expect(l).toMatchObject({ mum: PARENTS.length - 1, dad: 0, mix: 1, jawWidth: 1, chin: -0.12, height: 0 })
    expect('evil' in l).toBe(false)
  })
  it('random looks are valid and parents come from the right lists', () => {
    for (let n = 0; n < 50; n++) {
      const l = randomLook()
      expect(normalizeLook(l)).toEqual(l)
      expect(MOTHERS).toContain(l.mum)
      expect(FATHERS).toContain(l.dad)
      expect(ITEM[heritageSkin(l)].slot).toBe('skin')
    }
  })
  it('mix blends the parents', () => {
    const l = { ...DEFAULT_LOOK, mum: 0, dad: 9, mix: 0 }
    expect(resolveLook(l).jawWidth).toBeCloseTo(PARENTS[0].face.jawWidth!)
    expect(resolveLook({ ...l, mix: 1 }).jawWidth).toBeCloseTo(PARENTS[9].face.jawWidth!)
    expect(resolveLook({ ...l, mix: 1, jawWidth: 0.5 }).jawWidth).toBeCloseTo(PARENTS[9].face.jawWidth! + 0.5)
  })
})
