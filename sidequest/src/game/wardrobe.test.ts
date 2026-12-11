import { describe, expect, it } from 'vitest'
import sql from '../../supabase/migrations/20261211000000_creator_v2.sql?raw'
import { BODY_SLOTS, canWear, DEFAULT_AVATAR, ITEM, ITEMS, isFree, lockReason, normalizeAvatar, randomAvatar, SLOTS, STORES } from './wardrobe'

const P0 = { level: 1, missions: 0, duo: 0 }

describe('catalog', () => {
  it('ids are unique and every slot has free starters and a store', () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length)
    for (const s of SLOTS) {
      expect(ITEMS.some((i) => i.slot === s && isFree(i))).toBe(true)
      expect(STORES.some((st) => st.slots.includes(s)) || BODY_SLOTS.includes(s)).toBe(true)
      if (BODY_SLOTS.includes(s)) expect(ITEMS.filter((i) => i.slot === s).every((i) => i.price === 0)).toBe(true)
    }
  })
  it('default and random avatars only use free items', () => {
    for (const s of SLOTS) expect(isFree(ITEM[DEFAULT_AVATAR[s]])).toBe(true)
    for (let n = 0; n < 50; n++) {
      const a = randomAvatar()
      for (const s of SLOTS) expect(isFree(ITEM[a[s]])).toBe(true)
    }
  })
  it('SQL seed matches the TypeScript catalog exactly', () => {
    const rows = [...sql.matchAll(/\('([^']+)', '([^']+)', '((?:[^']|'')*)', (\d+), '(\w+)', (\d+), (\d+), (\d+), \d+\)/g)].map((m) => ({
      id: m[1], slot: m[2], name: m[3].replace(/''/g, "'"), price: +m[4], rarity: m[5], minLevel: +m[6], minMissions: +m[7], minDuo: +m[8],
    }))
    expect(rows).toEqual(
      ITEMS.map((i) => ({ id: i.id, slot: i.slot, name: i.name, price: i.price, rarity: i.rarity, minLevel: i.minLevel ?? 1, minMissions: i.minMissions ?? 0, minDuo: i.minDuo ?? 0 })),
    )
  })
})

describe('unlocks', () => {
  it('locks by level, missions and duo level', () => {
    expect(lockReason(ITEM['hair-flattop'], P0)?.text).toBe('Ab Level 3')
    expect(lockReason(ITEM['hair-flattop'], { ...P0, level: 3 })).toBeNull()
    expect(lockReason(ITEM['top-mvp'], { ...P0, missions: 24 })).not.toBeNull()
    expect(lockReason(ITEM['scene-duo'], { ...P0, duo: 5 })).toBeNull()
  })
  it('wearable = free, owned, or an earned reward', () => {
    const none = new Set<string>()
    expect(canWear(ITEM['hair-mohawk'], none, P0)).toBe(true)
    expect(canWear(ITEM['hair-afro'], none, { level: 50, missions: 99, duo: 20 })).toBe(false) // must be bought
    expect(canWear(ITEM['hair-afro'], new Set(['hair-afro']), P0)).toBe(true)
    expect(canWear(ITEM['top-crew'], none, { ...P0, duo: 3 })).toBe(true)
    expect(canWear(ITEM['top-crew'], none, P0)).toBe(false)
  })
})

describe('legacy avatars', () => {
  it('convert numeric configs', () => {
    expect(normalizeAvatar({ skin: 1, hair: 4, hairColor: 3, outfit: 2, accessory: 1, bg: 2 })).toEqual({
      ...DEFAULT_AVATAR, skin: 'skin-2', hair: 'hair-bun', hairColor: 'hc-pink', top: 'top-tank', face: 'face-shades', scene: 'scene-violet',
    })
  })
  it('repairs unknown or misplaced ids', () => {
    expect(normalizeAvatar({ ...DEFAULT_AVATAR, top: 'hair-afro', hair: 'nope' })).toEqual(DEFAULT_AVATAR)
    expect(normalizeAvatar(null)).toEqual(DEFAULT_AVATAR)
  })
})
