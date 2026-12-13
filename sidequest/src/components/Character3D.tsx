import { lazy, Suspense } from 'react'
import type { StageProps } from '../three/Stage'
import { AvatarArt } from './Avatar'

// three.js is ~600 kB: only load it where the 3D character is shown
const Impl = lazy(() => import('../three/Stage'))

export function Character3D(props: StageProps) {
  return (
    <Suspense fallback={<AvatarArt config={props.avatar} className={props.className} />}>
      <Impl {...props} />
    </Suspense>
  )
}
