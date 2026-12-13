import { describe, expect, it } from 'vitest'
import raw from '../../supabase/functions/osm-proxy/filters.json?raw'
import { SPOT, SPOT_CATS } from './spotMeta'

describe('osm-proxy filters', () => {
  it('match the hotspot kinds (run npm run gen:osm after changing spotMeta)', () => {
    const file = JSON.parse(raw)
    expect(file).toEqual([...new Set(SPOT_CATS.flatMap((c) => SPOT[c].osm))])
  })
})
