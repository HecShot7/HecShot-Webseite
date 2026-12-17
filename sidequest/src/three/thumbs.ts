/**
 * Picker thumbnails rendered from the real 3D character: one shared offscreen renderer draws
 * them one after another and keeps the pictures as object URLs.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Look } from '../game/look'
import type { AvatarConfig } from '../game/wardrobe'
import { buildHuman } from './human/build'
import { loadHuman } from './human/data'
import { selectWear, wearIds } from './human/outfit'
import { loadWear } from './human/wear'
import { sexOf } from './human/weights'

export type ThumbView = 'face' | 'hair' | 'ear' | 'chest' | 'torso'

const SIZE = 160
const KEEP = 160

let gl: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null
function context() {
  if (gl) return gl
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(1)
  renderer.setSize(SIZE, SIZE, false)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  scene.environmentIntensity = 0.35
  scene.add(new THREE.HemisphereLight('#FFF4F2', '#463A66', 0.55))
  const key = new THREE.DirectionalLight('#FFE2CC', 2.8)
  key.position.set(2.4, 2.4, 2.2)
  const rim = new THREE.DirectionalLight('#A18AFF', 2.0)
  rim.position.set(-2.5, 1.8, -2)
  const fill = new THREE.DirectionalLight('#F498C3', 0.4)
  fill.position.set(-2, 0.5, 2)
  scene.add(key, rim, fill)
  gl = { renderer, scene, camera: new THREE.PerspectiveCamera(24, 1, 0.02, 20) }
  return gl
}

const cache = new Map<string, Promise<string>>()
/** tiles still showing each picture: queued ones nobody waits for any more are skipped */
const wanted = new Map<string, number>()
let chain: Promise<unknown> = Promise.resolve()

async function draw(avatar: AvatarConfig, look: Look, view: ThumbView) {
  const data = await loadHuman()
  const sel = selectWear(avatar, sexOf(look))
  const set = await loadWear(wearIds(sel), sel.skin).catch(() => undefined)
  const { renderer, scene, camera } = context()
  const rig = buildHuman(data, avatar, look, set ? { set, sel } : undefined)
  try {
    // turn, height of the look-at point below the head joint, distance
    const [turn, drop, dist] = ({ face: [-0.35, 0.03, 0.66], hair: [-0.62, 0.02, 0.72], ear: [-1.05, 0.06, 0.5], chest: [-0.25, 0.16, 1.1], torso: [-0.22, 0.33, 1.85] } as const)[view]
    rig.root.rotation.y = turn
    rig.animate(0, 0)
    scene.add(rig.root)
    const y = rig.headY - drop
    camera.position.set(0, y + dist * 0.05, dist)
    camera.lookAt(0, y, 0)
    renderer.render(scene, camera)
    const blob = await new Promise<Blob | null>((ok) => renderer.domElement.toBlob(ok, 'image/webp', 0.85))
    if (!blob) throw new Error('thumbnail failed')
    return URL.createObjectURL(blob)
  } finally {
    scene.remove(rig.root)
    rig.dispose()
  }
}

/**
 * a picture of the character wearing this config; cached, drawn one at a time.
 * Call release() once the picture is no longer shown.
 */
export function thumb(avatar: AvatarConfig, look: Look, view: ThumbView): { url: Promise<string>; release(): void } {
  const key = JSON.stringify([avatar, look, view])
  wanted.set(key, (wanted.get(key) ?? 0) + 1)
  let done = false
  const release = () => {
    if (done) return
    done = true
    const n = (wanted.get(key) ?? 1) - 1
    if (n > 0) wanted.set(key, n)
    else wanted.delete(key)
  }
  let p = cache.get(key)
  if (p) {
    // most recently used last
    cache.delete(key)
    cache.set(key, p)
    return { url: p, release }
  }
  p = chain.then(() => {
    if (!wanted.has(key)) throw new Error('no longer wanted')
    return draw(avatar, look, view)
  })
  chain = p.catch(() => undefined)
  p.catch(() => cache.delete(key))
  cache.set(key, p)
  while (cache.size > KEEP) {
    const [old, op] = cache.entries().next().value as [string, Promise<string>]
    cache.delete(old)
    op.then((u) => URL.revokeObjectURL(u), () => undefined)
  }
  return { url: p, release }
}
