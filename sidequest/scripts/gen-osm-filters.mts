// Writes the hotspot OSM filters for the osm-proxy edge function, so the server
// builds the Overpass query itself (clients can't send arbitrary queries).
// Run: node --experimental-strip-types scripts/gen-osm-filters.mts
import { writeFileSync } from 'node:fs'
import { SPOT, SPOT_CATS } from '../src/game/spotMeta.ts'

const filters = [...new Set(SPOT_CATS.flatMap((c) => SPOT[c].osm))]
writeFileSync(new URL('../supabase/functions/osm-proxy/filters.json', import.meta.url), JSON.stringify(filters, null, 1) + '\n')
console.log(`✓ ${filters.length} filters`)
