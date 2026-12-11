import { describe, expect, it } from 'vitest'
import { ACTIVITIES, BOARD_CATS, QUEST_IDEAS, SPOT_CATS, activitiesForSpot } from './activities'
import { DIFFICULTIES } from './config'
import { classify, spotsFromOverpass } from '../lib/spots'

describe('mission board', () => {
  it('has unique ids, a sane shape and enough of everything', () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length)
    expect(ACTIVITIES.length).toBeGreaterThanOrEqual(380)
    for (const c of BOARD_CATS) expect(ACTIVITIES.filter((a) => a.cat === c).length).toBeGreaterThanOrEqual(10)
    for (const c of SPOT_CATS) expect(activitiesForSpot(c).length).toBeGreaterThanOrEqual(2)
    for (const a of ACTIVITIES) {
      expect(a.title.length).toBeLessThanOrEqual(120)
      expect(a.skills.length).toBeGreaterThan(0)
      if (a.method === 'checklist') expect(a.objectives?.length).toBeGreaterThan(0)
      if (a.method === 'value') expect(a.value?.target).toBeGreaterThan(0)
      if (a.method === 'gps') expect(a.spot).toBeDefined()
    }
  })
  it('daily quest ideas stay within the quest difficulty cap', () => {
    for (const g of QUEST_IDEAS) for (const i of g.items) expect(DIFFICULTIES.indexOf(i.difficulty)).toBeLessThanOrEqual(DIFFICULTIES.indexOf('normal'))
  })
})

describe('hotspots', () => {
  it('classifies OSM tags', () => {
    expect(classify({ amenity: 'cafe', name: 'X' })).toBe('cafe')
    expect(classify({ leisure: 'park' })).toBeNull() // unnamed parks are skipped
    expect(classify({ leisure: 'pitch', sport: 'basketball' })).toBe('sport')
    expect(classify({ leisure: 'pitch', sport: 'soccer' })).toBeNull()
    expect(classify({ tourism: 'viewpoint' })).toBe('viewpoint')
  })
  it('keeps named or self-explaining places, closest first, deduplicated', () => {
    const spots = spotsFromOverpass(
      [
        { type: 'node', id: 1, lat: 52.6, lon: 13.4, tags: { amenity: 'cafe', name: 'Fern' } },
        { type: 'node', id: 2, lat: 52.501, lon: 13.4, tags: { amenity: 'cafe', name: 'Nah' } },
        { type: 'node', id: 3, lat: 52.501, lon: 13.4, tags: { amenity: 'cafe', name: 'Nah' } },
        { type: 'node', id: 4, lat: 52.5, lon: 13.41, tags: { amenity: 'cafe' } },
        { type: 'way', id: 5, center: { lat: 52.5, lon: 13.402 }, tags: { tourism: 'viewpoint' } },
      ],
      52.5,
      13.4,
    )
    expect(spots.map((s) => s.name)).toEqual(['Nah', 'Aussichtspunkt', 'Fern'])
  })
})
