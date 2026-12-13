/**
 * Procedural, stylised 3D character built from an AvatarConfig (wardrobe items)
 * and a Look (heritage blend + sliders). Original geometry only – toon shading
 * with ink outlines in the SIDEQUEST palette.
 *
 * Units: metres-ish, feet at y = 0, facing +z. The head is modelled on a unit
 * sphere (deformed by face shape and sliders) and scaled down.
 */
import * as THREE from 'three'
import { INK, mix } from '../components/avatar/color'
import { resolveLook, type Look, type SliderKey } from '../game/look'
import { ITEM, type AvatarConfig } from '../game/wardrobe'
import { paintArm, paintBeard, paintFace, paintHairShell, paintTop } from './paint'

type V3 = THREE.Vector3
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const bump = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2))
const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
const it = (id: string) => ITEM[id] ?? { c: undefined, c2: undefined }

// ---------------------------------------------------------------- materials
const gradients: Record<string, THREE.DataTexture> = {}
/** toon ramps: cloth gets crisp bands, skin a gentler one (hard bands on faces read as stubble) */
function toonGradient(kind: 'cloth' | 'skin' = 'cloth') {
  if (gradients[kind]) return gradients[kind]
  const steps = kind === 'skin' ? [165, 215, 255] : [105, 180, 255]
  const t = new THREE.DataTexture(new Uint8Array(steps.flatMap((x) => [x, x, x, 255])), steps.length, 1, THREE.RGBAFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return (gradients[kind] = t)
}

/** everything created for one build, so it can be disposed in one go */
class Bag {
  items: { dispose(): void }[] = []
  add<T extends { dispose(): void }>(x: T) {
    this.items.push(x)
    return x
  }
  dispose() {
    for (const x of this.items) x.dispose()
    this.items = []
  }
}

function texture(bag: Bag, c: HTMLCanvasElement) {
  const t = bag.add(new THREE.CanvasTexture(c))
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function makeKit(bag: Bag) {
  const cache = new Map<string, THREE.Material>()
  const toon = (color: string, opts: { map?: THREE.Texture; emissive?: string; alphaTest?: number; side?: THREE.Side; skin?: boolean } = {}) => {
    const key = opts.map ? '' : `${color}|${opts.emissive ?? ''}|${opts.side ?? ''}|${opts.skin ? 's' : ''}`
    if (key && cache.has(key)) return cache.get(key)!
    const m = bag.add(
      new THREE.MeshToonMaterial({
        color: opts.map ? '#ffffff' : color,
        map: opts.map ?? null,
        gradientMap: toonGradient(opts.skin ? 'skin' : 'cloth'),
        emissive: opts.emissive ?? '#000000',
        emissiveIntensity: opts.emissive ? 0.9 : 0,
        alphaTest: opts.alphaTest ?? 0,
        side: opts.side ?? THREE.FrontSide,
      }),
    )
    if (key) cache.set(key, m)
    return m
  }
  const glass = (color: string, opacity: number) =>
    bag.add(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }))
  const glow = (color: string) => bag.add(new THREE.MeshBasicMaterial({ color }))
  const outlines = new Map<string, THREE.Material>()
  /** inverted-hull outline: back faces pushed out along the normal */
  const outline = (thickness: number, alphaMap?: THREE.Texture) => {
    const key = `${thickness}|${alphaMap?.uuid ?? ''}`
    if (outlines.has(key)) return outlines.get(key)!
    const m = bag.add(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, alphaMap: alphaMap ?? null, alphaTest: alphaMap ? 0.5 : 0 }))
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${thickness.toFixed(4)};`)
    }
    m.customProgramCacheKey = () => `outline${thickness}`
    outlines.set(key, m)
    return m
  }
  return { toon, glass, glow, outline }
}
type Kit = ReturnType<typeof makeKit>

// ---------------------------------------------------------------- geometry helpers
function mesh(bag: Bag, geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, pos?: V3) {
  bag.add(geo)
  const m = new THREE.Mesh(geo, mat)
  if (pos) m.position.copy(pos)
  parent.add(m)
  return m
}

function outlined(bag: Bag, kit: Kit, geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, thickness: number, alphaMap?: THREE.Texture) {
  const m = mesh(bag, geo, mat, parent)
  const o = new THREE.Mesh(geo, kit.outline(thickness, alphaMap))
  m.add(o)
  return m
}

/** capsule from a to b */
function limb(bag: Bag, kit: Kit, a: V3, b: V3, r: number, mat: THREE.Material, parent: THREE.Object3D, line = 0.006, r2 = r) {
  const len = a.distanceTo(b)
  const geo = r2 === r ? new THREE.CapsuleGeometry(r, len, 6, 16) : taper(r, r2, len)
  const m = outlined(bag, kit, geo, mat, parent, line)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())
  return m
}

/** tapered capsule (lathe): radius r at the bottom, r2 at the top */
function taper(r: number, r2: number, len: number) {
  const pts: THREE.Vector2[] = []
  const n = 8
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.cos(a) * r, -len / 2 + Math.sin(a) * r))
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.cos(a) * r2, len / 2 + Math.sin(a) * r2))
  }
  return new THREE.LatheGeometry(pts, 18)
}

function tube(bag: Bag, pts: V3[], r: number, mat: THREE.Material, parent: THREE.Object3D, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts, closed)
  return mesh(bag, new THREE.TubeGeometry(curve, Math.max(8, pts.length * 6), r, 8, closed), mat, parent)
}

// ---------------------------------------------------------------- head shape
interface Shape { sx: number; sy: number; sz: number; jaw: number; taper: number; chin: number; cheek: number }
const SHAPES: Record<string, Shape> = {
  'shape-oval': { sx: 0.84, sy: 1.06, sz: 0.95, jaw: 0, taper: 0.3, chin: 0, cheek: 0 },
  'shape-square': { sx: 0.88, sy: 1.02, sz: 0.95, jaw: 0.4, taper: 0.05, chin: 0.1, cheek: 0 },
  'shape-round': { sx: 0.92, sy: 0.99, sz: 0.97, jaw: 0.2, taper: 0.12, chin: -0.1, cheek: 0.4 },
  'shape-heart': { sx: 0.87, sy: 1.04, sz: 0.95, jaw: -0.3, taper: 0.5, chin: 0, cheek: 0.1 },
  'shape-long': { sx: 0.8, sy: 1.14, sz: 0.94, jaw: 0, taper: 0.28, chin: 0.1, cheek: -0.2 },
  'shape-strong': { sx: 0.89, sy: 1.06, sz: 0.96, jaw: 0.5, taper: 0.05, chin: 0.45, cheek: 0 },
}

type Face = Record<SliderKey, number>

function makeDeform(shape: Shape, f: Face) {
  const jaw = shape.jaw + f.jawWidth * 0.8
  const cheekbones = f.cheekbones + (shape === SHAPES['shape-heart'] ? 0.4 : 0)
  const cheeks = f.cheeks + shape.cheek
  const chin = shape.chin + f.chin
  return (p: V3) => {
    let { x, y, z } = p
    const ax = Math.abs(x)
    const sgn = Math.sign(x) || 1
    const lower = smooth(0.05, -0.9, y)
    // jaw width and chin taper
    x *= 1 + jaw * 0.16 * bump(y, -0.5, 0.3) - (shape.taper + 0.15) * lower * lower * 0.42
    // chin forward / length
    z += chin * 0.12 * bump(y, -0.85, 0.22) * smooth(0.1, 0.8, z)
    if (y < -0.35) y += (y + 0.35) * 0.32 * f.chinLength
    // cheekbones and cheeks
    const cb = bump(y, -0.02, 0.2) * smooth(0.25, 0.75, z) * smooth(0.35, 0.75, ax)
    x += sgn * cb * 0.08 * cheekbones
    const ck = bump(y, -0.35, 0.22) * smooth(0.15, 0.7, z) * smooth(0.25, 0.7, ax)
    x += sgn * ck * 0.07 * cheeks
    z += ck * 0.03 * cheeks
    // brow ridge
    z += bump(y, 0.3, 0.1) * smooth(0.6, 0.95, z) * (1 - smooth(0.3, 0.75, ax)) * (0.02 + 0.06 * f.browDepth)
    // flatter face, soft eye sockets
    if (z > 0.55) z = 0.55 + (z - 0.55) * 0.8
    z -= 0.05 * bump(ax, 0.34, 0.14) * bump(y, 0.07, 0.12) * smooth(0.6, 0.9, p.z)
    p.set(x * shape.sx, y * shape.sy, z * shape.sz)
    return p
  }
}

// ---------------------------------------------------------------- build
export interface Rig {
  root: THREE.Group
  head: THREE.Group
  chest: THREE.Object3D
  arms: THREE.Group[]
  lids: { mesh: THREE.Object3D; open: number; closed: number }[]
  headY: number
  height: number
  dispose(): void
}

const BUILDS: Record<string, { sh: number; chest: number; waist: number; arm: number; leg: number }> = {
  'build-slim': { sh: 0.165, chest: 0.135, waist: 0.115, arm: 0.04, leg: 0.064 },
  'build-normal': { sh: 0.185, chest: 0.15, waist: 0.13, arm: 0.045, leg: 0.07 },
  'build-broad': { sh: 0.205, chest: 0.165, waist: 0.15, arm: 0.05, leg: 0.077 },
  'build-strong': { sh: 0.215, chest: 0.175, waist: 0.14, arm: 0.057, leg: 0.08 },
  'build-hero': { sh: 0.23, chest: 0.19, waist: 0.14, arm: 0.065, leg: 0.085 },
}

const SLEEVES: Record<string, 'none' | 'short' | 'long' | 'wide'> = {
  'top-tank': 'none', 'top-vest': 'none', 'top-shirt': 'short', 'top-tee': 'short', 'top-hawaii': 'short', 'top-crew': 'short', 'top-mvp': 'short', 'top-kimono': 'wide',
}
const PANTS: Record<string, string> = { 'top-hoodie': '#252330', 'top-track': '#252330', 'top-suit': '#1F1C2E', 'top-gold': '#1F1C2E', 'top-racer': '#13121A', 'top-kimono': '#1B1922' }

export function buildCharacter(a: AvatarConfig, look: Look): Rig {
  const bag = new Bag()
  const kit = makeKit(bag)
  const f = resolveLook(look)
  const root = new THREE.Group()

  const skin = it(a.skin).c ?? '#D49E79'
  const hairItem = it(a.hairColor)
  const hairC = hairItem.c ?? '#1B1922'
  const top = it(a.top)
  const c1 = top.c ?? '#2f2c3d'
  const c2 = top.c2 ?? mix(c1, '#FFFFFF', 0.3)
  const B = BUILDS[a.build] ?? BUILDS['build-normal']
  const muscle = 1 + f.muscle * 0.22
  const sh = B.sh + f.shoulders * 0.022
  const chestR = B.chest * (1 + f.muscle * 0.06)
  const waistR = B.waist + Math.max(0, f.belly) * 0.035 + Math.min(0, f.belly) * 0.012
  const armR = B.arm * muscle
  const legR = B.leg * (1 + f.muscle * 0.08)
  const legLen = 0.8 * (1 + f.legs * 0.07)
  const torsoLen = 0.52
  const hipY = legLen + 0.06
  const shoulderY = hipY + torsoLen - 0.05
  const neckR = 0.056 * (1 + f.neck * 0.22) * (B.sh / 0.185) ** 0.5
  const R = 0.152 // head radius (stylised: a bit large)
  const headY = hipY + torsoLen + 0.035 + R * 0.95

  const skinMat = kit.toon(skin, { skin: true })
  const sleeve = SLEEVES[a.top] ?? 'long'
  const puffy = a.top === 'top-puffer' ? 1.12 : 1

  // ---------------- torso (lathe with an even profile so the print maps cleanly)
  const profile = (t: number) => {
    // t: 0 = hip, 1 = neck
    const hip = waistR * 1.04
    const waist = waistR + Math.max(0, f.belly) * 0.02 * bump(t, 0.3, 0.2)
    const chest = chestR
    let r: number
    if (t < 0.35) r = hip + (waist - hip) * smooth(0, 0.35, t)
    else if (t < 0.75) r = waist + (chest - waist) * smooth(0.35, 0.72, t)
    else r = chest + (neckR * 1.25 - chest) * smooth(0.82, 1, t) ** 1.4
    return r * puffy
  }
  const pts: THREE.Vector2[] = []
  const N = 26
  for (let i = 0; i <= N; i++) {
    const t = i / N
    pts.push(new THREE.Vector2(Math.max(0.001, profile(t)), t * torsoLen))
  }
  pts.push(new THREE.Vector2(0.001, torsoLen + 0.005))
  const torsoGeo = new THREE.LatheGeometry(pts, 40, Math.PI, Math.PI * 2)
  const topTex = texture(bag, paintTop(a.top, c1, c2, skin))
  const topMat = kit.toon(c1, { map: topTex })
  const chest = new THREE.Group()
  chest.position.y = hipY
  root.add(chest)
  const torso = outlined(bag, kit, torsoGeo, topMat, chest, 0.006)
  torso.scale.set((sh / chestR) * 0.88, 1, 0.74)
  if (f.belly > 0.2) {
    const belly = outlined(bag, kit, new THREE.SphereGeometry(waistR * 0.9, 20, 14), topMat, chest, 0.006)
    belly.position.set(0, torsoLen * 0.28, waistR * 0.2 * f.belly)
    belly.scale.set(1, 0.9, 0.8)
  }
  // shoulders
  const shoulderMat = sleeve === 'none' && a.top !== 'top-vest' ? skinMat : sleeve === 'none' ? kit.toon(c2) : topMat
  for (const s of [-1, 1]) {
    const d = outlined(bag, kit, new THREE.SphereGeometry(armR * 1.22 * puffy, 18, 12), shoulderMat, chest, 0.006)
    d.position.set(s * (sh - armR * 0.4), torsoLen - 0.075, 0)
  }
  // collars, hoods
  if (a.top === 'top-hoodie') {
    const hood = outlined(bag, kit, new THREE.TorusGeometry(neckR * 1.9, neckR * 0.85, 12, 28, Math.PI * 1.25), kit.toon(mix(c1, INK, 0.1)), chest, 0.006)
    hood.position.set(0, torsoLen - 0.01, -0.02)
    hood.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.875 + Math.PI)
  }
  if (a.top === 'top-turtle' || a.top === 'top-puffer' || a.top === 'top-track' || a.top === 'top-racer') {
    const col = outlined(bag, kit, new THREE.CylinderGeometry(neckR * 1.25, neckR * 1.4, a.top === 'top-turtle' ? 0.09 : 0.05, 20, 1, true), kit.toon(a.top === 'top-turtle' ? c1 : c2, { side: THREE.DoubleSide }), chest, 0.005)
    col.position.y = torsoLen + 0.025
  }
  if (['top-jacket', 'top-leather', 'top-suit', 'top-gold', 'top-denim', 'top-shirt', 'top-hawaii'].includes(a.top)) {
    for (const s of [-1, 1]) {
      const flap = mesh(bag, new THREE.BoxGeometry(0.06, 0.012, 0.075), kit.toon(a.top === 'top-denim' ? '#F3EFEF' : mix(c1, INK, 0.1)), chest)
      flap.position.set(s * neckR * 1.3, torsoLen - 0.005, 0.03)
      flap.rotation.set(0.5, s * -0.5, s * 0.35)
    }
  }

  // ---------------- neck & hips & legs
  const neck = outlined(bag, kit, new THREE.CylinderGeometry(neckR, neckR * 1.15, 0.1, 18), skinMat, root, 0.005)
  neck.position.y = hipY + torsoLen + 0.01
  const pantsC = PANTS[a.top] ?? '#2B2E48'
  const pantsMat = kit.toon(pantsC)
  const hip = outlined(bag, kit, new THREE.CylinderGeometry(waistR * 1.06 * 0.9 * (sh / chestR), legR * 2.3, 0.14, 24), pantsMat, root, 0.006)
  hip.scale.z = 0.8
  hip.position.y = hipY - 0.03
  const shoeMat = kit.toon('#F3EFEF')
  const soleMat = kit.toon('#F498C3')
  for (const s of [-1, 1]) {
    const top = v(s * legR * 1.15, hipY - 0.04, 0)
    const knee = v(s * legR * 1.2, legLen * 0.52, 0.012)
    const ankle = v(s * legR * 1.15, 0.08, 0)
    limb(bag, kit, top, knee, legR, pantsMat, root)
    limb(bag, kit, knee, ankle, legR * 0.82, pantsMat, root, 0.006, legR * 0.95)
    const shoe = outlined(bag, kit, new THREE.CapsuleGeometry(0.048, 0.1, 6, 14), shoeMat, root, 0.005)
    shoe.position.set(s * legR * 1.2, 0.045, 0.045)
    shoe.rotation.x = Math.PI / 2
    shoe.scale.set(1.05, 1, 0.75)
    const sole = mesh(bag, new THREE.BoxGeometry(0.1, 0.018, 0.21), soleMat, root)
    sole.position.set(s * legR * 1.2, 0.009, 0.045)
  }

  // ---------------- arms
  const tat = it(a.tattoo)
  const armTex = texture(bag, paintArm(skin, a.tattoo, tat.c))
  const armSkin = kit.toon(skin, { map: armTex, skin: true })
  const sleeveMat = sleeve === 'none' && a.top === 'top-vest' ? kit.toon(c2) : topMat
  const arms: THREE.Group[] = []
  for (const s of [-1, 1]) {
    const arm = new THREE.Group()
    arm.position.set(s * (sh - armR * 0.3), shoulderY, 0)
    root.add(arm)
    arms.push(arm)
    const elbow = v(s * 0.06, -0.27, -0.015)
    const wrist = v(s * 0.1, -0.51, 0.045)
    const upperMat = sleeve === 'long' || sleeve === 'wide' || a.top === 'top-vest' ? sleeveMat : armSkin
    const lowerMat = sleeve === 'long' || sleeve === 'wide' ? sleeveMat : armSkin
    const vestShirt = a.top === 'top-vest'
    limb(bag, kit, v(), elbow, armR * (sleeve === 'long' ? 1.08 * puffy : 1), vestShirt ? kit.toon(c2) : upperMat, arm)
    limb(bag, kit, elbow, wrist, armR * 0.85 * (sleeve === 'long' ? 1.08 * puffy : 1), vestShirt ? kit.toon(c2) : lowerMat, arm, 0.006, armR * 0.95)
    if (sleeve === 'short') {
      const sl = outlined(bag, kit, new THREE.CylinderGeometry(armR * 1.35, armR * 1.5, 0.15, 18, 1, true), kit.toon(c1, { side: THREE.DoubleSide, map: topTex }), arm, 0.005)
      sl.position.copy(elbow).multiplyScalar(0.28)
      sl.quaternion.setFromUnitVectors(v(0, 1, 0), elbow.clone().normalize().negate())
    }
    if (sleeve === 'wide') {
      const sl = outlined(bag, kit, new THREE.CylinderGeometry(armR * 1.3, armR * 2.6, 0.32, 18, 1, true), kit.toon(c1, { side: THREE.DoubleSide, map: topTex }), arm, 0.005)
      sl.position.copy(elbow).lerp(wrist, 0.35)
      sl.quaternion.setFromUnitVectors(v(0, 1, 0), elbow.clone().sub(wrist).normalize())
    }
    if (sleeve === 'long' && ['top-bomber', 'top-track', 'top-hoodie', 'top-puffer'].includes(a.top)) {
      const cuff = outlined(bag, kit, new THREE.CylinderGeometry(armR * 1.02, armR * 1.02, 0.035, 16), kit.toon(a.top === 'top-hoodie' ? mix(c1, INK, 0.15) : c2), arm, 0.004)
      cuff.position.copy(wrist).lerp(elbow, 0.08)
      cuff.quaternion.setFromUnitVectors(v(0, 1, 0), elbow.clone().sub(wrist).normalize())
    }
    // hand
    const hand = outlined(bag, kit, new THREE.SphereGeometry(armR * 1.05, 16, 12), skinMat, arm, 0.005)
    hand.position.copy(wrist).add(v(s * 0.004, -0.055, 0.005))
    hand.scale.set(0.85, 1.35, 0.6)
    const thumb = outlined(bag, kit, new THREE.CapsuleGeometry(armR * 0.32, 0.03, 4, 8), skinMat, arm, 0.004)
    thumb.position.copy(wrist).add(v(-s * 0.002, -0.04, 0.03))
    thumb.rotation.set(0.5, 0, s * 0.3)
  }

  // ---------------- neck accessories (on the chest, in chest space)
  const neckItem = it(a.neck)
  const metal = (c?: string) => kit.toon(c ?? '#F2CE83', { emissive: mix(c ?? '#F2CE83', INK, 0.75) })
  const chain = (r: number, tubeR: number, mat: THREE.Material, drop = 0.06) => {
    const p: V3[] = []
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * Math.PI * 2
      const front = Math.max(0, Math.cos(t))
      p.push(v(Math.sin(t) * r * 1.15, torsoLen + 0.012 - front * drop, Math.cos(t) * r * 0.95 + front * 0.025))
    }
    tube(bag, p, tubeR, mat, chest, true)
    return v(0, torsoLen + 0.012 - drop, r * 0.95 + 0.03)
  }
  switch (a.neck) {
    case 'neck-chain':
    case 'neck-palm':
    case 'neck-tags': {
      const mat = metal(neckItem.c)
      const end = chain(neckR * 1.5, 0.004, mat, a.neck === 'neck-chain' ? 0.08 : 0.11)
      if (a.neck === 'neck-palm') {
        const leaf = mesh(bag, new THREE.ConeGeometry(0.018, 0.04, 5), mat, chest, end.clone().add(v(0, -0.02, 0.005)))
        leaf.rotation.x = Math.PI
      }
      if (a.neck === 'neck-tags')
        for (const o of [-0.012, 0.012]) mesh(bag, new THREE.BoxGeometry(0.022, 0.034, 0.004), metal('#C9D3E6'), chest, end.clone().add(v(o, -0.02, 0.006 + o * 0.2)))
      break
    }
    case 'neck-gold': {
      const mat = metal(neckItem.c)
      const end = chain(neckR * 1.55, 0.009, mat, 0.1)
      const med = mesh(bag, new THREE.CylinderGeometry(0.026, 0.026, 0.008, 20), mat, chest, end.clone().add(v(0, -0.025, 0.01)))
      med.rotation.x = Math.PI / 2
      break
    }
    case 'neck-choker':
      tube(bag, Array.from({ length: 20 }, (_, i) => v(Math.sin((i / 20) * Math.PI * 2) * neckR * 1.08, 0, Math.cos((i / 20) * Math.PI * 2) * neckR * 1.08)), 0.008, kit.toon(neckItem.c ?? INK), chest, true).position.y = torsoLen + 0.05
      break
    case 'neck-scarf': {
      const mat = kit.toon(neckItem.c ?? '#FFAD76')
      const ring = outlined(bag, kit, new THREE.TorusGeometry(neckR * 1.45, 0.03, 12, 28), mat, chest, 0.005)
      ring.rotation.x = Math.PI / 2 + 0.15
      ring.position.y = torsoLen + 0.02
      const end = outlined(bag, kit, new THREE.BoxGeometry(0.05, 0.16, 0.02), mat, chest, 0.005)
      end.position.set(0.04, torsoLen - 0.08, chestR * 0.72)
      end.rotation.z = 0.1
      break
    }
  }

  // ---------------- head
  const head = new THREE.Group()
  head.position.y = headY
  head.scale.setScalar(R)
  root.add(head)
  const shape = SHAPES[a.faceShape] ?? SHAPES['shape-oval']
  const deform = makeDeform(shape, f)
  const headGeo = new THREE.SphereGeometry(1, 72, 54)
  const pos = headGeo.attributes.position
  const tmp = v()
  for (let i = 0; i < pos.count; i++) {
    tmp.fromBufferAttribute(pos, i)
    deform(tmp)
    pos.setXYZ(i, tmp.x, tmp.y, tmp.z)
  }
  headGeo.computeVertexNormals()
  /** a point on the deformed face for front-view coordinates */
  const at = (x: number, y: number, push = 0) => {
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
    return deform(v(x, y, z)).add(v(0, 0, push))
  }

  const eyeX = 0.34 + f.eyeSpacing * 0.05
  const eyeY = 0.06
  const mk = it(a.makeup)
  const faceTex = texture(
    bag,
    paintFace({
      skin, hair: hairC, hairStyle: a.hair, beard: a.beard, makeup: a.makeup, makeupColor: mk.c, marks: a.marks, marksColor: it(a.marks).c, eyeX, eyeY,
    }),
  )
  outlined(bag, kit, headGeo, kit.toon(skin, { map: faceTex, skin: true }), head, 0.04)

  // ears
  for (const s of [-1, 1]) {
    const p = deform(v(s * 0.995, 0.02, -0.06))
    const ear = outlined(bag, kit, new THREE.SphereGeometry(1, 16, 12), skinMat, head, 0.12)
    ear.position.copy(p)
    const es = 1 + f.earSize * 0.25
    ear.scale.set(0.09 * es, 0.22 * es, 0.15 * es)
    ear.rotation.y = s * 0.35
    const inner = mesh(bag, new THREE.SphereGeometry(1, 12, 8), kit.toon(mix(skin, '#7A3E4E', 0.25)), ear)
    inner.position.set(s * 0.45, 0, 0.15)
    inner.scale.set(0.5, 0.6, 0.6)
  }

  // eyes
  const lids: Rig['lids'] = []
  const eyeR = 0.13 * (1 + f.eyeSize * 0.2)
  const eyeItem = it(a.eyeColor)
  const neon = a.eyes === 'eyes-neon'
  const iris = neon ? '#F498C3' : eyeItem.c ?? '#6B4128'
  const lidMat = a.makeup === 'mk-smokey' || a.makeup === 'mk-glitter' ? kit.toon(mix(skin, mk.c ?? '#3A2E48', 0.55), { skin: true }) : skinMat
  const liner = a.makeup === 'mk-neon' ? kit.glow(mk.c ?? '#F498C3') : kit.toon(INK)
  const linerW = a.makeup === 'mk-liner' || a.makeup === 'mk-wing' || a.makeup === 'mk-neon' ? 0.028 : 0.016
  const close: Record<string, [number, number, number, number]> = {
    // upper L, upper R, lower L, lower R (0 open … 1 closed)
    'eyes-classic': [0.18, 0.18, 0, 0],
    'eyes-happy': [0.22, 0.22, 0.45, 0.45],
    'eyes-chill': [0.5, 0.5, 0.1, 0.1],
    'eyes-focus': [0.38, 0.38, 0.35, 0.35],
    'eyes-smirk': [0.18, 0.42, 0, 0.25],
    'eyes-wink': [0.18, 0.98, 0, 0.3],
    'eyes-boss': [0.45, 0.45, 0.15, 0.15],
    'eyes-star': [0.12, 0.12, 0, 0],
    'eyes-neon': [0.2, 0.2, 0.05, 0.05],
  }
  const cl = close[a.eyes] ?? close['eyes-classic']
  for (const s of [-1, 1]) {
    const idx = s < 0 ? 0 : 1
    const g = new THREE.Group()
    const c = at(s * eyeX, eyeY)
    g.position.copy(c).add(v(0, 0, -eyeR * 0.55))
    g.rotation.z = s * f.eyeTilt * 0.22
    head.add(g)
    mesh(bag, new THREE.SphereGeometry(eyeR, 24, 16), kit.toon('#F3EFEF'), g)
    const cap = (r: number, th: number, mat: THREE.Material) => {
      const m = mesh(bag, new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, th), mat, g)
      m.rotation.x = Math.PI / 2
      return m
    }
    cap(eyeR * 1.004, 0.62, neon ? kit.glow(iris) : kit.toon(iris))
    if (eyeItem.c2) cap(eyeR * 1.006, 0.3, kit.toon(eyeItem.c2))
    cap(eyeR * 1.008, a.eyes === 'eyes-star' ? 0.18 : 0.28, kit.toon(INK))
    // highlight
    if (a.eyes === 'eyes-star') {
      const st = mesh(bag, new THREE.OctahedronGeometry(eyeR * 0.22), kit.glow('#FFF6D8'), g, v(eyeR * 0.25, eyeR * 0.25, eyeR * 0.98))
      st.scale.z = 0.3
    } else mesh(bag, new THREE.SphereGeometry(eyeR * 0.13, 8, 6), kit.glow('#FFFFFF'), g, v(eyeR * 0.3, eyeR * 0.32, eyeR * 0.93))
    // upper lid (with liner on its rim) and lower lid
    const up = new THREE.Group()
    g.add(up)
    mesh(bag, new THREE.SphereGeometry(eyeR * 1.07, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidMat, up)
    const rim = mesh(bag, new THREE.TorusGeometry(eyeR * 1.075, linerW, 6, 24, Math.PI), liner, up)
    rim.rotation.x = Math.PI / 2
    if (a.makeup === 'mk-wing') {
      const wing = mesh(bag, new THREE.ConeGeometry(0.035, 0.16, 6), liner, up, v(s * eyeR * 1.1, 0, eyeR * 0.15))
      wing.rotation.z = s * -1.2
    }
    const angle = (c: number) => -1.25 + c * (1.25 + 1.48)
    up.rotation.x = angle(cl[idx])
    lids.push({ mesh: up, open: angle(cl[idx]), closed: angle(1) })
    const low = mesh(bag, new THREE.SphereGeometry(eyeR * 1.06, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skinMat, g)
    low.rotation.x = 1.25 - cl[idx + 2] * 0.95
  }

  // brows
  const browC = a.hair === 'hair-none' || a.hair === 'hair-buzz' ? mix(hairC === '#E9E6EF' ? '#8C8494' : hairC, skin, 0.25) : mix(hairC, INK, 0.2)
  const browMat = kit.toon(browC)
  const browStyle: Record<string, { r: number; arch: number; gap?: boolean; double?: boolean }> = {
    'brow-natural': { r: 0.034, arch: 0.05 },
    'brow-thick': { r: 0.05, arch: 0.04 },
    'brow-thin': { r: 0.02, arch: 0.06 },
    'brow-straight': { r: 0.036, arch: 0 },
    'brow-arched': { r: 0.03, arch: 0.11 },
    'brow-slit': { r: 0.036, arch: 0.05, gap: true },
    'brow-double': { r: 0.036, arch: 0.05, gap: true, double: true },
  }
  const bs = browStyle[a.brows] ?? browStyle['brow-natural']
  const browY = 0.3 + f.browHeight * 0.07 - (a.eyes === 'eyes-boss' || a.eyes === 'eyes-focus' ? 0.04 : 0)
  for (const s of [-1, 1]) {
    const xs = [0.12, 0.25, 0.4, 0.55].map((x) => x + f.eyeSpacing * 0.04)
    const ys = [0, bs.arch, bs.arch * 0.9, -0.02].map((d, i) => browY + d - (i === 0 ? 0.02 : 0) + (i === 3 ? s * f.eyeTilt * 0.03 : 0))
    const p = xs.map((x, i) => at(s * x, ys[i], 0.035))
    if (!bs.gap) tube(bag, p, bs.r, browMat, head)
    else {
      tube(bag, [p[0], p[1], p[1].clone().lerp(p[2], 0.25)], bs.r, browMat, head)
      tube(bag, [p[1].clone().lerp(p[2], bs.double ? 0.85 : 0.6), p[2], p[3]], bs.r, browMat, head)
    }
  }

  // nose
  const noseStyle: Record<string, { w: number; l: number; b: number; up?: boolean; hook?: boolean }> = {
    'nose-straight': { w: 1, l: 1, b: 1 },
    'nose-small': { w: 0.8, l: 0.85, b: 0.8 },
    'nose-wide': { w: 1.35, l: 1, b: 0.9 },
    'nose-hook': { w: 1, l: 1.1, b: 1.25, hook: true },
    'nose-button': { w: 0.9, l: 0.8, b: 0.75, up: true },
    'nose-boxer': { w: 1.35, l: 0.95, b: 0.55 },
  }
  const ns = noseStyle[a.nose] ?? noseStyle['nose-straight']
  const nw = ns.w * (1 + f.noseWidth * 0.3)
  const nl = 0.27 * ns.l * (1 + f.noseLength * 0.22)
  const nb = 0.08 * ns.b * (1 + f.noseBridge * 0.5)
  const tipY = eyeY - nl
  const tip = at(0, tipY).add(v(0, ns.up ? 0.02 : 0, 0.08 + nb * 0.7))
  const bridgeTop = at(0, eyeY + 0.08, 0.005)
  const noseMat = kit.toon(mix(skin, '#E8A090', 0.08), { skin: true })
  limb(bag, kit, bridgeTop, tip.clone().add(v(0, 0.04, -0.03)), 0.045 * nw, noseMat, head, 0.0)
  if (ns.hook) mesh(bag, new THREE.SphereGeometry(0.055, 12, 10), noseMat, head, bridgeTop.clone().lerp(tip, 0.55).add(v(0, 0, 0.025)))
  const tipM = outlined(bag, kit, new THREE.SphereGeometry(0.075 * nw, 16, 12), noseMat, head, 0.03)
  tipM.position.copy(tip)
  tipM.scale.set(1, ns.up ? 0.95 : 0.85, 0.9)
  for (const s of [-1, 1]) {
    const wing = mesh(bag, new THREE.SphereGeometry(0.055 * nw, 12, 10), noseMat, head, tip.clone().add(v(s * 0.075 * nw, -0.025, -0.045)))
    wing.scale.set(1, 0.8, 0.9)
    mesh(bag, new THREE.SphereGeometry(0.022 * nw, 8, 6), kit.toon(mix(skin, INK, 0.55)), head, tip.clone().add(v(s * 0.04 * nw, -0.06, -0.01)))
  }

  // mouth
  const lipStyle: Record<string, { w: number; f: number }> = {
    'lips-natural': { w: 1, f: 1 },
    'lips-full': { w: 1.05, f: 1.4 },
    'lips-thin': { w: 0.95, f: 0.65 },
    'lips-wide': { w: 1.3, f: 1 },
  }
  const ls = lipStyle[a.lips] ?? lipStyle['lips-natural']
  const mw = 0.2 * ls.w * (1 + f.mouthWidth * 0.22)
  const lf = ls.f * (1 + f.lipFull * 0.35)
  const my = Math.min(tipY - 0.17, -0.42) - f.chinLength * 0.02
  const lipC = mk.c && (a.makeup === 'mk-red' || a.makeup === 'mk-berry' || a.makeup === 'mk-chrome') ? mk.c : mix(skin, '#B85C6A', 0.38)
  const lipMat = a.makeup === 'mk-chrome' ? kit.toon(lipC, { emissive: '#3A4256' }) : kit.toon(lipC)
  const smile = a.eyes === 'eyes-happy' ? 0.035 : a.eyes === 'eyes-smirk' ? 0.02 : 0.012
  const P = (x: number, y: number, push: number) => at(x, my + y, push)
  const upper = tube(bag, [P(-mw, smile, 0.0), P(-mw * 0.45, 0.03 * lf, 0.025), P(0, 0.018 * lf, 0.035), P(mw * 0.45, 0.03 * lf, 0.025), P(mw, smile, 0.0)], 0.026 * lf, lipMat, head)
  upper.scale.z = 0.8
  tube(bag, [P(-mw * 0.85, smile * 0.4 - 0.015, 0.0), P(-mw * 0.4, -0.045 * lf, 0.03), P(mw * 0.4, -0.045 * lf, 0.03), P(mw * 0.85, smile * 0.4 - 0.015, 0.0)], 0.032 * lf, lipMat, head)
  tube(bag, [P(-mw * 1.02, smile + 0.004, 0.012), P(0, -0.004, 0.05), P(mw * 1.02, smile + 0.004, 0.012)], 0.009, kit.toon(mix(lipC, INK, 0.6)), head)

  // beard (shell on a slightly larger head)
  if (a.beard !== 'beard-none' && a.beard !== 'beard-stubble') {
    const tex = texture(bag, paintBeard(hairC, a.beard))
    const m = outlined(bag, kit, headGeo, kit.toon(hairC, { map: tex, alphaTest: 0.5 }), head, 0.035, tex)
    m.scale.setScalar(a.beard === 'beard-full' ? 1.07 : 1.045)
    m.position.set(0, -0.02, 0.02)
  }

  // hair
  const headItem = a.head
  const covering = ['head-cap', 'head-beanie', 'head-bucket', 'head-fedora', 'head-snap', 'head-bandana', 'head-crown'].includes(headItem)
  addHair(bag, kit, head, headGeo, a.hair, hairC, hairItem.c2, covering, deform)

  // hats
  addHat(bag, kit, head, headItem, shape)
  // glasses
  addGlasses(bag, kit, head, a.face, eyeX, eyeY, at(eyeX, eyeY).z + eyeR * 0.6)
  // earrings
  addEarrings(bag, kit, head, a.ear, deform, f.earSize)

  root.scale.setScalar(1 + f.height * 0.06)
  const height = (headY + R * 1.2) * root.scale.y
  return {
    root, head, chest, arms, lids, headY: headY * root.scale.y, height,
    dispose: () => bag.dispose(),
  }
}

// ---------------------------------------------------------------- hair
function addHair(bag: Bag, kit: Kit, head: THREE.Group, headGeo: THREE.BufferGeometry, style: string, c: string, c2: string | undefined, covered: boolean, deform: (p: V3) => V3) {
  if (style === 'hair-none' || style === 'hair-buzz' || style === 'hair-fade') return
  const mat = kit.toon(c)
  const mat2 = c2 ? kit.toon(c2) : mat
  const line = 0.04
  const vol = (geo: THREE.BufferGeometry, p: V3, s: V3, m: THREE.Material = mat) => {
    const o = outlined(bag, kit, geo, m, head, line)
    o.position.copy(p)
    o.scale.copy(s)
    return o
  }
  const ball = (p: V3, s: V3 | number, m: THREE.Material = mat) => vol(new THREE.SphereGeometry(1, 20, 14), p, typeof s === 'number' ? v(s, s, s) : s, m)
  const onTop = !covered
  const scalp = (x: number, y: number, z: number, push = 0) => {
    const p = deform(v(x, y, z).normalize())
    return p.add(p.clone().normalize().multiplyScalar(push))
  }

  // shell: painted cap on a slightly larger head
  const shellStyles = ['hair-side', 'hair-curls', 'hair-long', 'hair-bun', 'hair-afro', 'hair-ponytail', 'hair-flattop', 'hair-spacebuns', 'hair-wolf', 'hair-pompadour', 'hair-slick', 'hair-bob', 'hair-braids', 'hair-dreads', 'hair-undercut', 'hair-mohawk']
  if (shellStyles.includes(style) && style !== 'hair-mohawk' && style !== 'hair-undercut') {
    const tex = texture(bag, paintHairShell(c, c2, style))
    const shell = outlined(bag, kit, headGeo, kit.toon(c, { map: tex, alphaTest: 0.5 }), head, line, tex)
    shell.scale.setScalar(style === 'hair-slick' ? 1.03 : 1.055)
  }

  switch (style) {
    case 'hair-side':
      if (onTop) {
        ball(scalp(0.35, 0.8, 0.45, -0.05), v(0.55, 0.28, 0.5)).rotation.z = -0.4
        ball(scalp(-0.2, 0.85, 0.3, -0.1), v(0.6, 0.3, 0.6))
      }
      break
    case 'hair-curls':
    case 'hair-afro': {
      if (style === 'hair-afro' && onTop) ball(v(0, 0.4, -0.12), v(1.4, 1.25, 1.3))
      const n = style === 'hair-afro' ? 0 : 70
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / n) * 1.25
        const r = Math.sqrt(Math.max(0, 1 - y * y))
        const a = i * 2.399963
        const p = v(Math.cos(a) * r, y, Math.sin(a) * r)
        if (p.z > 0.35 && p.y < 0.55) continue // keep the face free
        if (!onTop && p.y > 0.3) continue
        ball(scalp(p.x, p.y, p.z, 0.05), 0.16 + (i % 3) * 0.02)
      }
      break
    }
    case 'hair-long':
    case 'hair-bob':
    case 'hair-braids':
    case 'hair-dreads': {
      if (style === 'hair-bob') {
        const bob = vol(new THREE.SphereGeometry(1.14, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), v(0, 0.08, -0.06), v(0.98, 1.05, 1.02))
        bob.rotation.x = -0.12
        break
      }
      if (style === 'hair-long') {
        const back = vol(new THREE.CapsuleGeometry(0.75, 1.1, 8, 20), v(0, -0.55, -0.4), v(1.05, 1, 0.55))
        back.rotation.x = 0.12
        for (const s of [-1, 1]) {
          const strand = vol(new THREE.CapsuleGeometry(0.2, 1.0, 6, 12), v(s * 0.8, -0.5, 0.0), v(1, 1, 0.8))
          strand.rotation.z = s * 0.08
        }
        break
      }
      // braids / dreads: many hanging strands around the back
      const n = style === 'hair-braids' ? 22 : 16
      const r = style === 'hair-braids' ? 0.07 : 0.1
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 0.15 + (i / (n - 1)) * Math.PI * 1.7 // from one side around the back
        const x = Math.sin(a + Math.PI) * 0.92
        const z = Math.cos(a + Math.PI) * 0.92 - 0.05
        if (z > 0.35) continue
        const startP = scalp(x, 0.15, z, 0.02)
        const len = 1.1 + (i % 3) * 0.12
        const pts = [startP, startP.clone().add(v(x * 0.15, -len * 0.5, z * 0.1)), startP.clone().add(v(x * 0.2, -len, z * 0.15))]
        tube(bag, pts, r, mat2, head)
        if (style === 'hair-braids') mesh(bag, new THREE.SphereGeometry(r * 1.4, 8, 6), kit.toon('#F2CE83'), head, pts[2])
      }
      if (onTop && style === 'hair-dreads') ball(v(0, 0.95, -0.25), v(0.5, 0.35, 0.5))
      break
    }
    case 'hair-bun':
      ball(v(0, onTop ? 1.15 : 0.55, onTop ? -0.25 : -1.0), 0.38)
      break
    case 'hair-spacebuns':
      if (onTop) for (const s of [-1, 1]) ball(v(s * 0.62, 0.95, -0.05), 0.34, mat2)
      break
    case 'hair-ponytail': {
      const p0 = v(0, 0.55, -1.0)
      mesh(bag, new THREE.TorusGeometry(0.14, 0.05, 8, 16), kit.toon('#F498C3'), head, p0).rotation.x = 0.4
      tube(bag, [p0, v(0, 0.1, -1.35), v(0, -0.6, -1.25), v(0, -1.1, -1.05)], 0.17, mat2, head)
      break
    }
    case 'hair-mohawk':
    case 'hair-undercut':
      if (onTop) {
        if (style === 'hair-mohawk') {
          for (let i = 0; i < 7; i++) {
            const a = -0.5 + (i / 6) * 2.3 // from forehead over the top to the back
            const p = scalp(0, Math.cos(a), Math.sin(a) * -1 + 0.0001, 0)
            const fin = vol(new THREE.ConeGeometry(0.16, 0.6, 8), p.clone().add(p.clone().normalize().multiplyScalar(0.22)), v(0.6, 1, 1.2), mat2)
            fin.quaternion.setFromUnitVectors(v(0, 1, 0), p.clone().normalize())
          }
        } else {
          const top = vol(new THREE.SphereGeometry(1, 24, 14), v(0, 0.78, 0.05), v(0.78, 0.42, 0.95))
          top.rotation.x = 0.25
        }
      }
      break
    case 'hair-flattop':
      if (onTop) vol(new THREE.CylinderGeometry(0.8, 0.88, 0.5, 24), v(0, 1.0, -0.05), v(1, 1, 1))
      break
    case 'hair-wolf':
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2
        const p = scalp(Math.sin(a) * 0.85, 0.35, Math.cos(a) * 0.85, 0.05)
        if (p.z > 0.6) continue
        const spike = vol(new THREE.ConeGeometry(0.17, 0.55, 6), p.clone().add(v(0, -0.15, 0)), v(1, 1, 1))
        spike.rotation.set(Math.cos(a) * -0.35, 0, Math.sin(a) * 0.35 + Math.PI)
      }
      if (onTop) ball(v(0, 0.75, -0.05), v(0.92, 0.45, 0.95))
      break
    case 'hair-pompadour':
      if (onTop) {
        const pomp = ball(v(0, 0.95, 0.35), v(0.7, 0.45, 0.65))
        pomp.rotation.x = -0.4
        ball(v(0, 0.85, -0.15), v(0.82, 0.38, 0.8))
      }
      break
  }
}

// ---------------------------------------------------------------- hats
function addHat(bag: Bag, kit: Kit, head: THREE.Group, id: string, shape: Shape) {
  if (id === 'head-none') return
  const item = it(id)
  const c1 = item.c ?? '#A18AFF'
  const c2 = item.c2 ?? mix(c1, INK, 0.25)
  const g = new THREE.Group()
  g.scale.set(shape.sx / 0.86, shape.sy / 1.06, shape.sz / 0.95)
  head.add(g)
  const mat = kit.toon(c1)
  const line = 0.04
  const o = (geo: THREE.BufferGeometry, m: THREE.Material, p: V3) => {
    const x = outlined(bag, kit, geo, m, g, line)
    x.position.copy(p)
    return x
  }
  switch (id) {
    case 'head-cap':
    case 'head-snap': {
      o(new THREE.SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), mat, v(0, 0.28, -0.02)).scale.set(0.98, 0.85, 1.05)
      const brim = o(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 32), id === 'head-snap' ? kit.toon(c2) : kit.toon(c2), v(0, 0.33, 0.85))
      brim.scale.set(1, 1, 0.8)
      brim.rotation.x = id === 'head-snap' ? 0 : 0.12
      o(new THREE.SphereGeometry(0.07, 8, 6), kit.toon(c2), v(0, 1.14, -0.02))
      break
    }
    case 'head-beanie': {
      o(new THREE.SphereGeometry(1.06, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), mat, v(0, 0.22, -0.03)).scale.set(1, 1.05, 1)
      const rim = o(new THREE.TorusGeometry(1.02, 0.12, 10, 36), kit.toon(mix(c1, INK, 0.12)), v(0, 0.26, -0.03))
      rim.rotation.x = Math.PI / 2
      break
    }
    case 'head-phones': {
      const band = o(new THREE.TorusGeometry(1.12, 0.07, 10, 32, Math.PI), kit.toon(INK), v(0, 0.05, -0.05))
      band.scale.y = 1.05
      for (const s of [-1, 1]) {
        const cup = o(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 24), mat, v(s * 1.03, 0.0, -0.05))
        cup.rotation.z = Math.PI / 2
      }
      break
    }
    case 'head-bandana': {
      const band = o(new THREE.TorusGeometry(1.0, 0.13, 10, 36), mat, v(0, 0.48, -0.02))
      band.rotation.x = Math.PI / 2 - 0.15
      band.scale.set(1.0, 1.02, 1)
      o(new THREE.SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.32), mat, v(0, 0.12, -0.05)).scale.set(1.02, 1.0, 1.04)
      for (const s of [-1, 1]) o(new THREE.ConeGeometry(0.12, 0.4, 6), mat, v(s * 0.12, 0.3, -1.05)).rotation.set(0.4, 0, s * 0.7 + Math.PI)
      break
    }
    case 'head-bucket': {
      o(new THREE.CylinderGeometry(0.85, 1.02, 0.55, 32), mat, v(0, 0.88, -0.03))
      o(new THREE.CylinderGeometry(1.05, 1.5, 0.22, 32, 1, true), kit.toon(c1, { side: THREE.DoubleSide }), v(0, 0.55, -0.03))
      break
    }
    case 'head-fedora': {
      o(new THREE.CylinderGeometry(0.78, 0.95, 0.62, 32), mat, v(0, 0.95, -0.03))
      o(new THREE.CylinderGeometry(0.955, 0.96, 0.14, 32), kit.toon(c2), v(0, 0.72, -0.03))
      o(new THREE.CylinderGeometry(1.65, 1.65, 0.05, 40), mat, v(0, 0.64, -0.03)).rotation.x = 0.06
      break
    }
    case 'head-crown': {
      const gold = kit.toon(c1, { emissive: '#5A4310' })
      o(new THREE.CylinderGeometry(0.72, 0.68, 0.32, 32, 1, true), kit.toon(c1, { emissive: '#5A4310', side: THREE.DoubleSide }), v(0, 1.08, -0.03))
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        o(new THREE.ConeGeometry(0.11, 0.3, 4), gold, v(Math.sin(a) * 0.7, 1.38, Math.cos(a) * 0.7 - 0.03))
        mesh(bag, new THREE.OctahedronGeometry(0.07), kit.glow(i % 2 ? '#F498C3' : '#5FD3E8'), g, v(Math.sin(a) * 0.73, 1.08, Math.cos(a) * 0.73 - 0.03))
      }
      break
    }
    case 'head-visor': {
      const vis = mesh(bag, new THREE.CylinderGeometry(1.12, 1.12, 0.3, 32, 1, true, -1.15, 2.3), kit.glass(c1, 0.75), g, v(0, 0.08, -0.02))
      vis.scale.z = 1.08
      const band = mesh(bag, new THREE.CylinderGeometry(1.13, 1.13, 0.05, 32, 1, true, -1.15, 2.3), kit.glow(c1), g, v(0, 0.24, -0.02))
      band.scale.z = 1.08
      break
    }
  }
}

// ---------------------------------------------------------------- glasses
function addGlasses(bag: Bag, kit: Kit, head: THREE.Group, id: string, ex: number, ey: number, z: number) {
  if (id === 'face-none') return
  const item = it(id)
  const g = new THREE.Group()
  g.position.set(0, ey, z + 0.06)
  head.add(g)
  const frameC = item.c ?? INK
  const frame = kit.toon(id === 'face-shades' ? INK : frameC)
  const lensFor: Record<string, [string, number]> = {
    'face-shades': ['#13121A', 0.92],
    'face-round': ['#BFD9FF', 0.2],
    'face-heart': ['#F498C3', 0.6],
    'face-aviator': ['#6B4128', 0.65],
    'face-led': ['#5FD3E8', 0.85],
  }
  const [lc, lo] = lensFor[id] ?? ['#13121A', 0.8]
  if (id === 'face-led') {
    const bar = mesh(bag, new THREE.BoxGeometry(ex * 2 + 0.5, 0.2, 0.06), kit.glow(lc), g)
    bar.scale.z = 1
    for (let i = 0; i < 4; i++) mesh(bag, new THREE.BoxGeometry(ex * 2 + 0.52, 0.018, 0.065), kit.toon(INK), g, v(0, -0.07 + i * 0.047, 0))
  } else {
    const shapeFor = (): THREE.Shape => {
      const s = new THREE.Shape()
      if (id === 'face-heart') {
        s.moveTo(0, -0.17)
        s.bezierCurveTo(0.22, 0, 0.18, 0.17, 0, 0.08)
        s.bezierCurveTo(-0.18, 0.17, -0.22, 0, 0, -0.17)
      } else if (id === 'face-aviator') {
        s.moveTo(-0.17, 0.1)
        s.lineTo(0.17, 0.1)
        s.bezierCurveTo(0.2, -0.05, 0.08, -0.2, 0, -0.18)
        s.bezierCurveTo(-0.15, -0.18, -0.2, -0.02, -0.17, 0.1)
      } else if (id === 'face-round') s.absarc(0, 0, 0.15, 0, Math.PI * 2, false)
      else {
        const w = 0.2, h = 0.14, r = 0.05
        s.moveTo(-w + r, -h)
        s.lineTo(w - r, -h)
        s.quadraticCurveTo(w, -h, w, -h + r)
        s.lineTo(w, h - r)
        s.quadraticCurveTo(w, h, w - r, h)
        s.lineTo(-w + r, h)
        s.quadraticCurveTo(-w, h, -w, h - r)
        s.lineTo(-w, -h + r)
        s.quadraticCurveTo(-w, -h, -w + r, -h)
      }
      return s
    }
    for (const sx of [-1, 1]) {
      const shape = shapeFor()
      const lens = mesh(bag, new THREE.ShapeGeometry(shape, 16), kit.glass(lc, lo), g, v(sx * ex, 0, 0))
      lens.renderOrder = 2
      const pts = shape.getPoints(32).map((p) => v(p.x, p.y, 0))
      tube(bag, pts, id === 'face-shades' ? 0.03 : 0.02, frame, g, true).position.set(sx * ex, 0, 0)
      // temple arm back to the ear
      const arm = mesh(bag, new THREE.BoxGeometry(0.03, 0.03, 0.9), frame, g, v(sx * (ex + 0.2), 0.05, -0.45))
      arm.rotation.y = sx * -0.15
    }
    tube(bag, [v(-ex + 0.15, 0.04, 0), v(0, 0.08, 0.02), v(ex - 0.15, 0.04, 0)], 0.018, frame, g)
  }
}

// ---------------------------------------------------------------- earrings
function addEarrings(bag: Bag, kit: Kit, head: THREE.Group, id: string, deform: (p: V3) => V3, earSize: number) {
  if (id === 'ear-none') return
  const item = it(id)
  const metalC = item.c ?? '#E9E6EF'
  const mat = kit.toon(metalC, { emissive: mix(metalC, INK, 0.8) })
  for (const s of [-1, 1]) {
    const lobe = deform(v(s * 1.0, -0.18 * (1 + earSize * 0.25), -0.02)).add(v(s * 0.04, 0, 0.02))
    switch (id) {
      case 'ear-stud':
      case 'ear-pearl':
        mesh(bag, new THREE.SphereGeometry(id === 'ear-pearl' ? 0.06 : 0.045, 10, 8), id === 'ear-pearl' ? kit.toon('#F3EFEF') : mat, head, lobe)
        break
      case 'ear-diamond':
        mesh(bag, new THREE.OctahedronGeometry(0.07), kit.glow(metalC), head, lobe)
        break
      case 'ear-hoops':
      case 'ear-gold': {
        const r = id === 'ear-gold' ? 0.22 : 0.13
        const h = mesh(bag, new THREE.TorusGeometry(r, id === 'ear-gold' ? 0.03 : 0.02, 8, 24), mat, head, lobe.clone().add(v(0, -r, 0)))
        h.rotation.y = Math.PI / 2
        break
      }
      case 'ear-cross':
        mesh(bag, new THREE.BoxGeometry(0.03, 0.18, 0.03), mat, head, lobe.clone().add(v(0, -0.1, 0)))
        mesh(bag, new THREE.BoxGeometry(0.11, 0.03, 0.03), mat, head, lobe.clone().add(v(0, -0.06, 0)))
        break
      case 'ear-multi':
        for (let i = 0; i < 3; i++) mesh(bag, new THREE.SphereGeometry(0.035, 8, 6), mat, head, deform(v(s * 1.0, 0.18 - i * 0.12, -0.1)).add(v(s * 0.08, 0, 0)))
        mesh(bag, new THREE.TorusGeometry(0.1, 0.018, 8, 20), mat, head, lobe.clone().add(v(0, -0.1, 0))).rotation.y = Math.PI / 2
        break
      case 'ear-feather': {
        const leaf = mesh(bag, new THREE.SphereGeometry(1, 12, 8), kit.toon(metalC), head, lobe.clone().add(v(0, -0.32, 0)))
        leaf.scale.set(0.03, 0.2, 0.08)
        mesh(bag, new THREE.CylinderGeometry(0.008, 0.008, 0.12), kit.toon('#F2CE83'), head, lobe.clone().add(v(0, -0.07, 0)))
        break
      }
    }
  }
}
