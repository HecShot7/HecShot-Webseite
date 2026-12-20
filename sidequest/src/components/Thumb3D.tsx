import { useEffect, useState } from 'react'
import type { Look } from '../game/look'
import type { AvatarConfig, Slot } from '../game/wardrobe'
import type { ThumbView } from '../three/thumbs'
import { AvatarArt } from './Avatar'

let gl: boolean | undefined
function webgl() {
  if (gl === undefined) {
    try {
      const c = document.createElement('canvas')
      gl = !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      gl = false
    }
  }
  return gl
}

/** which 3D close-up shows an item of this slot best (others keep the 2D picture) */
export const THUMB3D: Partial<Record<Slot, ThumbView>> = { hair: 'hair', hairColor: 'hair', beard: 'face', head: 'hair', face: 'face', ear: 'ear', makeup: 'face', neck: 'chest', top: 'torso', tattoo: 'torso', eyeColor: 'face', brows: 'face', marks: 'face' }

/** a picker thumbnail of the real 3D character; the 2D portrait stands in until it is drawn */
export function Thumb3D({ avatar, look, view, className = '' }: { avatar: AvatarConfig; look: Look; view: ThumbView; className?: string }) {
  const key = JSON.stringify([avatar, look, view])
  const [shot, setShot] = useState<{ key: string; url: string } | null>(null)
  useEffect(() => {
    if (typeof document === 'undefined' || !webgl()) return
    let live = true
    let release = () => {}
    import('../three/thumbs').then(({ thumb }) => {
      if (!live) return
      const t = thumb(avatar, look, view)
      release = t.release
      t.url.then(
        (url) => live && setShot({ key, url }),
        () => undefined,
      )
    })
    return () => {
      live = false
      release()
    }
    // the key covers avatar, look and view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (shot?.key === key) return <img src={shot.url} alt="" draggable={false} className={`object-cover ${className}`} />
  // while the 3D picture is drawn: a quiet shimmer, not a different-looking 2D figure
  if (typeof document !== 'undefined' && webgl()) return <div className={`thumb-wait ${className}`} aria-hidden />
  return <AvatarArt config={avatar} view="face" className={className} />
}

/** URL of the character's 3D portrait once drawn (null until then, or without WebGL) */
export function useFace(avatar: AvatarConfig, look: Look) {
  const key = JSON.stringify([avatar, look])
  const [shot, setShot] = useState<{ key: string; url: string } | null>(null)
  useEffect(() => {
    if (typeof document === 'undefined' || !webgl()) return
    let live = true
    let release = () => {}
    import('../three/thumbs').then(({ thumb }) => {
      if (!live) return
      const t = thumb(avatar, look, 'portrait')
      release = t.release
      t.url.then(
        (url) => live && setShot({ key, url }),
        () => undefined,
      )
    })
    return () => {
      live = false
      release()
    }
    // the key covers avatar and look
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return shot?.key === key ? shot.url : null
}
