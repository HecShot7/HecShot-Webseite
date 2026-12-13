// How OpenStreetMap lookups travel. With a Supabase backend they go through the
// cached `osm-proxy` edge function (shared cache, rate limit, coarse positions);
// in demo mode or when the proxy isn't deployed, straight to the public services.
export type OsmOp = 'spots' | 'search' | 'reverse'
export type OsmTransport = (op: OsmOp, params: Record<string, string>) => Promise<unknown>

/** thrown by a transport when the lookup should go to the public service instead */
export class OsmUnavailable extends Error {}

let transport: OsmTransport | null = null
export const setOsmTransport = (t: OsmTransport | null) => {
  transport = t
}

/** runs the lookup through the proxy if there is one; `direct` is the fallback */
export async function osmLookup<T>(op: OsmOp, params: Record<string, string>, direct: () => Promise<T>): Promise<T> {
  if (transport) {
    try {
      return (await transport(op, params)) as T
    } catch (e) {
      if (!(e instanceof OsmUnavailable)) throw e
    }
  }
  return direct()
}
