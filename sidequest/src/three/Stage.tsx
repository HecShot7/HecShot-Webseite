import { useEffect, useId, useRef, useState } from 'react'
import * as THREE from 'three'
import { AvatarArt } from '../components/Avatar'
import { RIM, Scene } from '../components/avatar/scene'
import type { Look } from '../game/look'
import { sexOf } from './human/weights'
import { ITEM, type AvatarConfig } from '../game/wardrobe'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { loadHuman, type HumanData } from './human/data'
import { buildHuman, type HumanRig } from './human/build'
import { loadWear, type WearSet } from './human/wear'
import { selectWear, wearIds, type Selection } from './human/outfit'

type Wear = { set: WearSet; sel: Selection }

export type Focus = 'body' | 'face' | 'torso'

export interface StageProps {
  avatar: AvatarConfig
  look: Look
  focus?: Focus
  /** drag to turn, pinch/scroll to zoom */
  interactive?: boolean
  className?: string
}

function webglOk() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Live 3D character on its scene backdrop. Falls back to the 2D portrait without WebGL. */
export default function Stage({ avatar, look, focus = 'body', interactive = true, className = '' }: StageProps) {
  const host = useRef<HTMLDivElement>(null)
  const uid = useId().replace(/:/g, '')
  const [failed, setFailed] = useState(() => typeof document === 'undefined' || !webglOk())
  const [data, setData] = useState<HumanData | null>(null)
  const api = useRef<{ setRig(d: HumanData, a: AvatarConfig, l: Look, w?: Wear): void; setFocus(f: Focus): void; setRim(c: string): void } | null>(null)

  // renderer lifecycle
  useEffect(() => {
    const el = host.current
    if (!el || failed) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1
    renderer.domElement.style.touchAction = interactive ? 'none' : 'auto'
    renderer.domElement.setAttribute('aria-hidden', 'true')
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26, 1, 0.02, 30)
    // soft studio reflections for skin, metal and glass
    const pmrem = new THREE.PMREMGenerator(renderer)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    scene.environment = env
    scene.environmentIntensity = 0.35
    scene.add(new THREE.HemisphereLight('#FFF4F2', '#463A66', 0.5))
    // key from the side and above: the face gets form instead of a flat front light
    const key = new THREE.DirectionalLight('#FFE2CC', 2.8)
    key.position.set(2.4, 2.4, 2.2)
    scene.add(key)
    const rim = new THREE.DirectionalLight('#A18AFF', 2.0)
    rim.position.set(-2.5, 1.8, -2)
    scene.add(rim)
    const fill = new THREE.DirectionalLight('#F498C3', 0.35)
    fill.position.set(-2, 0.5, 2)
    scene.add(fill)

    // floor: soft contact shadow and a neon ring
    const floor = new THREE.Group()
    const shadowTex = (() => {
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const g = c.getContext('2d')!
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
      gr.addColorStop(0, 'rgba(19,18,26,0.55)')
      gr.addColorStop(1, 'rgba(19,18,26,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, 128, 128)
      return new THREE.CanvasTexture(c)
    })()
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.002
    floor.add(shadow)
    const ringMat = new THREE.MeshBasicMaterial({ color: '#F498C3', transparent: true, opacity: 0.55 })
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.435, 64), ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.001
    floor.add(ring)
    scene.add(floor)

    const turntable = new THREE.Group()
    scene.add(turntable)
    let rig: HumanRig | null = null
    let height = 1.8
    let headY = 1.6
    let focus: Focus = 'body'
    let yaw = 0.35
    let yawTarget = -0.25
    let zoom = 1
    const target = new THREE.Vector3(0, 0.9, 0)
    const camPos = new THREE.Vector3(0, 1, 5)
    const want = { target: new THREE.Vector3(), dist: 4 }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const frame = () => {
      if (focus === 'face') {
        want.target.set(0, headY - 0.07, 0)
        want.dist = 1.3
      } else if (focus === 'torso') {
        want.target.set(0, headY - 0.3, 0)
        want.dist = 2.1
      } else {
        want.target.set(0, height * 0.5, 0)
        want.dist = height * 2.55
      }
    }

    api.current = {
      setRig(d, a, l, w) {
        const next = buildHuman(d, a, l, w)
        if (rig) {
          turntable.remove(rig.root)
          rig.dispose()
        }
        rig = next
        height = rig.height
        headY = rig.headY
        turntable.add(rig.root)
        frame()
      },
      setFocus(f) {
        focus = f
        zoom = 1
        if (f === 'face') yawTarget = 0
        frame()
      },
      setRim(c) {
        rim.color.set(c)
        ringMat.color.set(c)
      },
    }

    // resize
    const size = () => {
      const w = el.clientWidth || 1
      const h = el.clientHeight || 1
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(el)

    // input: drag to turn, wheel / pinch to zoom
    const pointers = new Map<number, { x: number; y: number }>()
    let pinch = 0
    const down = (e: PointerEvent) => {
      if (!interactive) return
      renderer.domElement.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      if (pointers.size === 1) yawTarget += (e.clientX - p.x) * 0.012
      p.x = e.clientX
      p.y = e.clientY
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch) zoom = Math.min(1.6, Math.max(0.55, zoom * (pinch / d)))
        pinch = d
      }
    }
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      pinch = 0
    }
    const wheel = (e: WheelEvent) => {
      if (!interactive) return
      e.preventDefault()
      zoom = Math.min(1.6, Math.max(0.55, zoom * (1 + Math.sign(e.deltaY) * 0.08)))
    }
    const cv = renderer.domElement
    cv.addEventListener('pointerdown', down)
    cv.addEventListener('pointermove', move)
    cv.addEventListener('pointerup', up)
    cv.addEventListener('pointercancel', up)
    cv.addEventListener('wheel', wheel, { passive: false })

    // loop – only while visible
    let raf = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    const clock = new THREE.Clock()
    function tick() {
      raf = 0
      if (!visible || document.hidden) return
      const dt = Math.min(0.05, clock.getDelta())
      const t = clock.elapsedTime
      yaw += (yawTarget - yaw) * Math.min(1, dt * 8)
      turntable.rotation.y = yaw
      target.lerp(want.target, Math.min(1, dt * 5))
      const dist = want.dist * zoom
      camPos.lerp(new THREE.Vector3(0, want.target.y + dist * 0.06, dist), Math.min(1, dt * 5))
      camera.position.copy(camPos)
      camera.lookAt(target)
      // idle: breathing, sway, glances, blinking (a still pose with reduced motion)
      rig?.animate(reduce ? 0 : t, reduce ? 0 : dt)
      renderer.render(scene, camera)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const vis = () => !document.hidden && !raf && (raf = requestAnimationFrame(tick))
    document.addEventListener('visibilitychange', vis)
    const lost = (e: Event) => {
      e.preventDefault()
      setFailed(true)
    }
    cv.addEventListener('webglcontextlost', lost)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', vis)
      cv.removeEventListener('webglcontextlost', lost)
      rig?.dispose()
      env.dispose()
      shadowTex.dispose()
      shadow.geometry.dispose()
      ring.geometry.dispose()
      ringMat.dispose()
      ;(shadow.material as THREE.Material).dispose()
      renderer.dispose()
      cv.remove()
      api.current = null
    }
  }, [failed, interactive])

  // the body model (~1 MB) loads once and is shared by every stage
  useEffect(() => {
    if (failed || data) return
    let live = true
    loadHuman().then(
      (d) => live && setData(d),
      (e) => {
        console.error(e)
        if (live) setFailed(true)
      },
    )
    return () => {
      live = false
    }
  }, [failed, data])

  // rebuild when the character changes (coalesced to one per frame while dragging sliders)
  useEffect(() => {
    if (failed || !data) return
    let live = true
    let id = 0
    const build = (w?: Wear) => {
      id = requestAnimationFrame(() => {
        if (!live) return
        try {
          api.current?.setRig(data, avatar, look, w)
        } catch (e) {
          console.error(e)
          setFailed(true)
        }
      })
    }
    // clothes, hair and skin textures load per piece (cached); without them the body still shows
    const sel = selectWear(avatar, sexOf(look))
    loadWear(wearIds(sel), sel.skin).then(
      (set) => live && build({ set, sel }),
      (e) => {
        console.error(e)
        if (live) build()
      },
    )
    return () => {
      live = false
      cancelAnimationFrame(id)
    }
  }, [avatar, look, failed, data])
  useEffect(() => api.current?.setFocus(focus), [focus, failed])
  useEffect(() => api.current?.setRim(RIM[avatar.scene] ?? '#F498C3'), [avatar.scene, failed])

  const sceneItem = ITEM[avatar.scene] ?? ITEM['scene-dusk']
  return (
    <div className={`relative overflow-hidden ${className}`} role="img" aria-label="3D-Charakter – zum Drehen ziehen">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <Scene item={sceneItem} uid={`st${uid}`} />
      </svg>
      {failed ? (
        <AvatarArt config={avatar} className="relative h-full w-full" />
      ) : (
        <>
          <div ref={host} className="absolute inset-0" data-testid="stage3d" data-ready={data ? 'true' : 'false'} />
          {!data && (
            <div className="absolute inset-0 grid place-items-center" aria-hidden>
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[#F498C3]" />
            </div>
          )}
        </>
      )}
    </div>
  )
}
