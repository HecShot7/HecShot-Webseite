/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_MAP_TILES_URL?: string
  readonly VITE_MAP_GLYPHS_URL?: string
  readonly VITE_GEOCODER_URL?: string
  readonly VITE_OVERPASS_URL?: string
  readonly VITE_BUNDLED_MAP?: string
  readonly VITE_VAPID_PUBLIC_KEY?: string
  /** 'off' sends OSM lookups straight to the public services instead of the osm-proxy function */
  readonly VITE_OSM_PROXY?: string
}
