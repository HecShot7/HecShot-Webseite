/**
 * Clothes: the MakeHuman tights helper (a skin-tight suit that follows every morph and the
 * skeleton) cut by garment() into top, sleeves, trousers and shoes, pushed out by a per-style
 * thickness, plus rigid collars and hoods on the neck bone.
 */
import * as THREE from 'three'
import type { Ctx } from './build'
import { CUT_GLSL, cutToUniforms, garment, type CutParams } from './cut'
import { NOISE } from './materials'
import { paintTop } from '../paint'
import { ITEM } from '../../game/wardrobe'
import { mix } from '../../components/avatar/color'

type Collar = 'none' | 'shirt' | 'jacket' | 'hood' | 'turtle' | 'puffer' | 'rib' | 'lapel'
interface TopStyle {
  sleeve: number
  neckDepth: number
  neckShape: number
  thick: number
  collar: Collar
  rough?: number
  metal?: number
  sheen?: number
  quilt?: boolean
  wide?: boolean
}
const TOPS: Record<string, TopStyle> = {
  'top-tee': { sleeve: 0.4, neckDepth: 0.012, neckShape: 0, thick: 0.003, collar: 'none' },
  'top-tank': { sleeve: -1, neckDepth: 0.05, neckShape: 0, thick: 0.003, collar: 'none' },
  'top-shirt': { sleeve: 0.42, neckDepth: 0.05, neckShape: 1, thick: 0.004, collar: 'none' },
  'top-hawaii': { sleeve: 0.42, neckDepth: 0.065, neckShape: 1, thick: 0.004, collar: 'none' },
  'top-crew': { sleeve: 0.36, neckDepth: 0.035, neckShape: 1, thick: 0.004, collar: 'none', sheen: 0.4 },
  'top-mvp': { sleeve: 0.36, neckDepth: 0.035, neckShape: 1, thick: 0.004, collar: 'none', sheen: 0.4 },
  'top-hoodie': { sleeve: 1, neckDepth: 0.015, neckShape: 0, thick: 0.009, collar: 'hood' },
  'top-jacket': { sleeve: 1, neckDepth: 0.08, neckShape: 1, thick: 0.009, collar: 'none' },
  'top-leather': { sleeve: 1, neckDepth: 0.08, neckShape: 1, thick: 0.009, collar: 'none', rough: 0.32 },
  'top-denim': { sleeve: 1, neckDepth: 0.08, neckShape: 1, thick: 0.009, collar: 'none' },
  'top-bomber': { sleeve: 1, neckDepth: 0.02, neckShape: 0, thick: 0.013, collar: 'rib', sheen: 0.3, rough: 0.6 },
  'top-track': { sleeve: 1, neckDepth: 0.03, neckShape: 1, thick: 0.006, collar: 'rib', rough: 0.5, sheen: 0.5 },
  'top-racer': { sleeve: 1, neckDepth: 0.02, neckShape: 0, thick: 0.008, collar: 'rib', rough: 0.45 },
  'top-suit': { sleeve: 1, neckDepth: 0.13, neckShape: 1, thick: 0.008, collar: 'none' },
  'top-gold': { sleeve: 1, neckDepth: 0.13, neckShape: 1, thick: 0.008, collar: 'none', metal: 0.75, rough: 0.32 },
  'top-turtle': { sleeve: 1, neckDepth: 0, neckShape: 2, thick: 0.004, collar: 'turtle' },
  'top-vest': { sleeve: -1, neckDepth: 0.12, neckShape: 1, thick: 0.007, collar: 'none' },
  'top-puffer': { sleeve: 1, neckDepth: 0.005, neckShape: 0, thick: 0.028, collar: 'puffer', quilt: true, sheen: 0.6, rough: 0.35 },
  'top-kimono': { sleeve: 0.85, neckDepth: 0.14, neckShape: 1, thick: 0.007, collar: 'none', wide: true, sheen: 0.8, rough: 0.35 },
}
const PANTS: Record<string, string> = { 'top-hoodie': '#252330', 'top-track': '#252330', 'top-suit': '#1F1C2E', 'top-gold': '#1F1C2E', 'top-racer': '#13121A', 'top-kimono': '#1B1922' }

const styleOf = (id: string) => TOPS[id] ?? TOPS['top-tee']

/** rest-space garment parameters for the current top */
export function cutUniforms(ctx: Ctx) {
  const st = styleOf(ctx.avatar.top)
  const S = ctx.restJoint('upperarm01.L')
  const W = ctx.restJoint('wrist.L')
  const hip = ctx.restJoint('upperleg01.L')
  const p: CutParams = {
    S, W,
    neck: ctx.restJoint('neck01'),
    hemY: hip.y - 0.01,
    waistY: hip.y + 0.06,
    ankleY: ctx.restJoint('foot.L').y + 0.012,
    sleeve: st.sleeve,
    neckDepth: st.neckDepth,
    neckShape: st.neckShape,
    topOn: 1,
  }
  cutCache.set(ctx, p)
  return cutToUniforms(p)
}
const cutCache = new WeakMap<Ctx, CutParams>()

const texCache = new Map<string, THREE.CanvasTexture>()
function topTexture(id: string, c1: string, c2: string, skin: string) {
  const key = `${id}|${c1}|${c2}|${skin}`
  let t = texCache.get(key)
  if (!t) {
    t = new THREE.CanvasTexture(paintTop(id, c1, c2, skin))
    t.colorSpace = THREE.SRGBColorSpace
    t.wrapS = THREE.RepeatWrapping
    t.anisotropy = 4
    texCache.set(key, t)
  }
  return t
}

export function addClothes(ctx: Ctx) {
  const { data, avatar } = ctx
  const cut = cutCache.get(ctx)!
  const st = styleOf(avatar.top)
  const item = ITEM[avatar.top] ?? { c: undefined, c2: undefined }
  const c1 = item.c ?? '#2f2c3d'
  const c2 = item.c2 ?? mix(c1, '#FFFFFF', 0.3)
  const pants = PANTS[avatar.top] ?? '#2B2E48'
  const ground = (() => {
    let m = Infinity
    for (const v of data.meshes.body.vert) m = Math.min(m, data.base[v * 3 + 1])
    return m
  })()

  const mat = ctx.track(
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: st.rough ?? 0.85,
      metalness: st.metal ?? 0,
      sheen: st.sheen ?? 0.25,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(c1).lerp(new THREE.Color('#ffffff'), 0.4),
    }),
  )
  const uniforms = {
    ...ctx.cut,
    // necklines and arm holes come from garment(), so the texture never paints skin
    uTop: { value: topTexture(avatar.top, c1, c2, c1) },
    uPants: { value: new THREE.Color(pants) },
    uGround: { value: ground },
    uQuilt: { value: st.quilt ? 1 : 0 },
    uRough: { value: st.rough ?? 0.85 },
  }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vRest;
uniform sampler2D uTop;
uniform vec3 uPants;
uniform float uGround, uQuilt, uRough;
float gRough = 0.85;
${NOISE}
${CUT_GLSL}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
vec2 gm = garment(vRest);
if (gm.x < 0.0) discard;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 p = vRest;
  vec3 col;
  float fold = sqFbm(vec3(p.x * 60.0, p.y * 18.0, p.z * 60.0));
  gRough = uRough;
  if (gm.y < 1.5) {
    float u = atan(p.x, p.z - 0.01) / 6.28318 + 0.5;
    float v = clamp((uNeck.y - p.y) / (uNeck.y - uHemY), 0.0, 1.0);
    col = texture2D(uTop, vec2(u, 1.0 - v)).rgb;
    if (uQuilt > 0.5) col *= 0.82 + 0.18 * smoothstep(0.0, 0.25, abs(sin(p.y * 70.0)));
  } else if (gm.y < 2.5) {
    vec3 D = uW - uS;
    float t = dot(vec3(abs(p.x), p.y, p.z) - uS, D) / dot(D, D);
    col = texture2D(uTop, vec2(0.25, 0.75 - t * 0.6)).rgb;
    // cuff
    if (uSleeve > 0.9) col *= 1.0 - 0.15 * smoothstep(0.93, 0.95, t);
    if (uQuilt > 0.5) col *= 0.82 + 0.18 * smoothstep(0.0, 0.25, abs(sin(t * 28.0)));
  } else if (gm.y < 3.5) {
    float denim = sqNoise(vec3(p.x * 900.0, p.y * 300.0, p.z * 900.0));
    col = uPants * (0.88 + denim * 0.2);
    // outer seam and waistband
    float seam = smoothstep(0.0015, 0.0, abs(abs(p.x) - 0.115 + (p.y - uHemY) * 0.02)) * step(p.y, uHemY);
    col *= 1.0 - seam * 0.25;
    gRough = 0.9;
  } else {
    float sole = smoothstep(uGround + 0.022, uGround + 0.018, p.y);
    col = mix(vec3(0.93, 0.91, 0.9), vec3(0.11, 0.1, 0.13), sole);
    float lace = step(0.04, p.z - 0.0) * smoothstep(0.012, 0.0, abs(p.x) - 0.0 - abs(p.x)) * 0.0;
    col *= 1.0 - lace;
    gRough = 0.6;
  }
  col *= 0.9 + fold * 0.18;
  diffuseColor.rgb = col;
}`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
  }
  mat.customProgramCacheKey = () => 'sq-cloth-v1'

  // thickness per region, read from the rest position of each packed vertex
  const tights = data.meshes.tights
  const offset = (v: number) => {
    const x = data.base[v * 3], y = data.base[v * 3 + 1], z = data.base[v * 3 + 2]
    const [d, r] = garment(cut, x, y, z)
    if (d < -0.02) return 0.002
    if (r === 1) return 0.004 + st.thick + (st.quilt ? Math.abs(Math.sin(y * 70)) * 0.006 : 0)
    if (r === 2) {
      const D = cut.W.clone().sub(cut.S)
      const t = new THREE.Vector3(Math.abs(x), y, z).sub(cut.S).dot(D) / D.dot(D)
      return 0.004 + st.thick * 0.9 + (st.wide ? Math.max(0, t - 0.3) * 0.06 : 0)
    }
    if (r === 3) return 0.005
    return 0.008 + Math.max(0, z - 0.02) * 0.05
  }
  const mesh = ctx.skinned(tights, mat, { offset })
  mesh.name = 'clothes'

  addCollar(ctx, st.collar, c1, c2)
}

/** rigid collar pieces on the neck, sized from the morphed neck */
function addCollar(ctx: Ctx, kind: Collar, c1: string, c2: string) {
  if (kind === 'none') return
  const { pos, data } = ctx
  const neck = ctx.joint('neck01')
  let rx = 0, zmin = Infinity, zmax = -Infinity
  for (const v of data.meshes.body.vert) {
    const y = pos[v * 3 + 1]
    if (Math.abs(y - (neck.y + 0.015)) > 0.006) continue
    const x = pos[v * 3], z = pos[v * 3 + 2]
    if (Math.abs(x) > 0.09) continue
    rx = Math.max(rx, Math.abs(x))
    zmin = Math.min(zmin, z)
    zmax = Math.max(zmax, z)
  }
  const rz = (zmax - zmin) / 2 || rx
  const zc = (zmin + zmax) / 2
  const bone = ctx.boneByName.get('neck01')!
  bone.updateMatrixWorld(true)
  const at = (o: THREE.Object3D, y: number) => {
    o.position.copy(bone.worldToLocal(new THREE.Vector3(0, y, zc)))
    bone.add(o)
  }
  const mat = (c: string, rough = 0.8) => ctx.track(new THREE.MeshStandardMaterial({ color: c, roughness: rough }))
  const ring = (r: number, tube: number, arc = Math.PI * 2) => {
    const g = ctx.track(new THREE.TorusGeometry(1, tube, 10, 40, arc))
    return { g, sx: rx + r, sz: rz + r }
  }
  switch (kind) {
    case 'hood': {
      const { g, sx, sz } = ring(0.03, 0.04, Math.PI * 1.25)
      const m = new THREE.Mesh(g, mat(c1))
      m.scale.set(sx, sz, 1)
      m.rotation.set(Math.PI / 2 - 0.35, 0, Math.PI * 1.125 + Math.PI)
      at(m, neck.y - 0.01)
      break
    }
    case 'puffer': {
      const { g, sx, sz } = ring(0.026, 0.026)
      const m = new THREE.Mesh(g, mat(c1, 0.4))
      m.scale.set(sx, sz, 1)
      m.rotation.x = Math.PI / 2 - 0.12
      at(m, neck.y + 0.012)
      break
    }
    case 'turtle': {
      const g = ctx.track(new THREE.CylinderGeometry(1, 1.06, 0.075, 36, 1, true))
      const m = new THREE.Mesh(g, mat(c1, 0.9))
      m.scale.set(rx + 0.008, 1, rz + 0.008)
      m.rotation.x = -0.12
      at(m, neck.y + 0.035)
      break
    }
    case 'rib': {
      const { g, sx, sz } = ring(0.006, 0.009)
      const m = new THREE.Mesh(g, mat(mix(c1, '#000000', 0.15)))
      m.scale.set(sx, sz, 1)
      m.rotation.x = Math.PI / 2 - 0.15
      at(m, neck.y + 0.004)
      break
    }
    case 'shirt':
    case 'jacket':
    case 'lapel': {
      // two flaps standing up around the back and sides of the neck, open at the front
      // a stand that folds outwards over the shoulders
      const h = kind === 'shirt' ? 0.02 : 0.03
      const g = ctx.track(new THREE.CylinderGeometry(1.45, 1.02, h, 40, 2, true, Math.PI * 0.22, Math.PI * 1.56))
      const m = new THREE.Mesh(g, ctx.track(new THREE.MeshStandardMaterial({ color: kind === 'lapel' ? c1 : kind === 'jacket' ? c1 : c2 === c1 ? c1 : c1, roughness: 0.8, side: THREE.DoubleSide })))
      m.scale.set(rx + 0.01, 1, rz + 0.01)
      m.rotation.x = -0.12
      at(m, neck.y + h * 0.1)
      break
    }
  }
}
