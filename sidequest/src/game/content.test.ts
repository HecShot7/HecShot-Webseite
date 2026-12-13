// Quality gate for the hand-written mission catalog: no duplicates, no empty
// or placeholder texts, every reference points to something that exists.
import { describe, expect, it } from 'vitest'
import { ACTIVITIES, BOARD_CATS } from './activities'
import { QUEST_IDEAS } from './questIdeas'
import { SPOT } from './spotMeta'
import { DIFFICULTIES, SKILLS } from './config'

const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß0-9]/g, '')
const words = (s: string) => new Set(s.toLowerCase().match(/[a-zäöüß]{4,}/g) ?? [])
const jaccard = (a: Set<string>, b: Set<string>) => {
  let i = 0
  for (const w of a) if (b.has(w)) i++
  return i / (a.size + b.size - i || 1)
}

describe('mission catalog', () => {
  it('has unique ids, titles and descriptions', () => {
    for (const key of ['id', 'title', 'desc'] as const) {
      const seen = new Map<string, string>()
      for (const a of ACTIVITIES) {
        const k = norm(a[key])
        expect(seen.get(k), `${key} of ${a.id} repeats ${seen.get(k)}`).toBeUndefined()
        seen.set(k, a.id)
      }
    }
  })

  it('has no near-duplicate missions', () => {
    const w = ACTIVITIES.map((a) => words(a.title + ' ' + a.desc))
    const pairs: string[] = []
    for (let i = 0; i < ACTIVITIES.length; i++)
      for (let j = i + 1; j < ACTIVITIES.length; j++) if (jaccard(w[i], w[j]) >= 0.6) pairs.push(`${ACTIVITIES[i].id} ~ ${ACTIVITIES[j].id}`)
    expect(pairs).toEqual([])
  })

  it('has real texts and valid references', () => {
    const skills = new Set<string>(SKILLS)
    for (const a of ACTIVITIES) {
      expect(a.title.length, a.id).toBeGreaterThanOrEqual(3)
      expect(a.title.length, a.id).toBeLessThanOrEqual(40)
      expect(a.desc.length, a.id).toBeGreaterThanOrEqual(25)
      expect(/lorem|todo|xxx|platzhalter|placeholder/i.test(a.title + a.desc), a.id).toBe(false)
      expect(BOARD_CATS, a.id).toContain(a.cat)
      expect(DIFFICULTIES as readonly string[], a.id).toContain(a.difficulty)
      expect(a.skills.length, a.id).toBeGreaterThan(0)
      for (const s of a.skills) expect(skills.has(s), `${a.id}: ${s}`).toBe(true)
      if (a.spot) expect(SPOT[a.spot], a.id).toBeDefined()
      if (a.minutes != null) expect(a.minutes > 0 && a.minutes <= 24 * 60 * 7, a.id).toBe(true)
      if (a.objectives) expect(a.objectives.length, a.id).toBeGreaterThan(1)
    }
  })

  it('offers every board category enough missions', () => {
    for (const c of BOARD_CATS) expect(ACTIVITIES.filter((a) => a.cat === c).length, c).toBeGreaterThanOrEqual(8)
  })
})

describe('quest ideas', () => {
  it('are unique', () => {
    const t = QUEST_IDEAS.flatMap((g) => g.items.map((i) => i.title))
    expect(new Set(t.map(norm)).size).toBe(t.length)
  })
})
