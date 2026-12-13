import { forwardRef, lazy, Suspense } from 'react'
import type { Props, WorldMapHandle } from './WorldMap'

export type { MapPoint, WorldMapHandle } from './WorldMap'

// MapLibre is ~1 MB: load it next to the first screen instead of inside the start bundle
const Impl = lazy(() => import('./WorldMap').then((m) => ({ default: m.WorldMap })))

export const WorldMap = forwardRef<WorldMapHandle, Props>(function LazyWorldMap(props, ref) {
  return (
    <Suspense fallback={<div className="absolute inset-0 animate-pulse bg-[#17151f]" aria-label="Karte lädt" />}>
      <Impl ref={ref} {...props} />
    </Suspense>
  )
})
