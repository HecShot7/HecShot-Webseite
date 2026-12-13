/**
 * Hair: layered shells grown from the scalp of the body mesh (they follow every head morph
 * and the skeleton) for volume and strands, plus procedural pieces for long styles:
 * a draped curtain, ponytail, buns, dreads and braids.
 */
import * as THREE from 'three'
import type { Ctx } from './build'
import type { MeshData } from './data'
import { NOISE } from './materials'
import { HAIRLINE_GLSL, hairline, hairlineUniforms, type Hairline } from './hairline'
import { ITEM } from '../../game/wardrobe'

type Extra = 'curtain' | 'pony' | 'bun' | 'spacebuns' | 'dreads' | 'braids'
export interface Style {
  kind?: number
  thick: number
  /** 0 plain, 1 side part volume, 2 pompadour, 3 flat top, 4 mohawk, 5 swept top */
  vol?: number
  curl?: number
  gloss?: number
  shells?: number
  ear?: number
  burn?: number
  front?: number
  extras?: Extra[]
  /** curtain: lowest point (metres below the head joint) and how far it wraps to the front */
  drop?: number
  wrap?: number
}
export const HAIR: Record<string, Style> = {
  'hair-side': { thick: 0.012, vol: 1 },
  'hair-buzz': { thick: 0.0025, shells: 3 },
  'hair-fade': { kind: 2, thick: 0.011, vol: 5 },
  'hair-undercut': { kind: 2, thick: 0.017, vol: 5 },
  'hair-mohawk': { kind: 1, thick: 0.075, vol: 4, shells: 12 },
  'hair-slick': { thick: 0.008, gloss: 1 },
  'hair-pompadour': { thick: 0.011, vol: 2, gloss: 0.6 },
  'hair-flattop': { thick: 0.012, vol: 3 },
  'hair-curls': { thick: 0.026, curl: 1, shells: 10, ear: 0.745 },
  'hair-afro': { thick: 0.145, curl: 1, shells: 14, ear: 0.72, burn: 0.72, vol: 6 },
  'hair-long': { thick: 0.012, ear: 0.712, extras: ['curtain'], drop: 0.3, wrap: 1.15 },
  'hair-wolf': { thick: 0.02, ear: 0.72, extras: ['curtain'], drop: 0.16, wrap: 1.2, vol: 1 },
  'hair-bob': { thick: 0.014, ear: 0.7, burn: 0.71, extras: ['curtain'], drop: 0.05, wrap: 0.95 },
  'hair-bun': { thick: 0.007, gloss: 0.6, extras: ['bun'] },
  'hair-spacebuns': { thick: 0.007, gloss: 0.6, extras: ['spacebuns'] },
  'hair-ponytail': { thick: 0.007, gloss: 0.6, extras: ['pony'] },
  'hair-dreads': { thick: 0.008, extras: ['dreads'] },
  'hair-braids': { thick: 0.006, extras: ['braids'] },
  'hair-none': { kind: 3, thick: 0 },
}

/** how far the shells stand off the scalp; a hat presses everything flat */
export function shellThick(st: Style, capped: boolean) {
  if (!capped) return st.thick
  return st.vol === 6 ? 0.016 : Math.min(0.02, st.thick * 0.45)
}

/** rest-space hairline for a style */
export function hairlineFor(ctx: Ctx, id: string): Hairline {
  const st = HAIR[id] ?? HAIR['hair-side']
  const fem = 1 - ctx.sex
  return {
    c: new THREE.Vector3(0, 0.755, 0.05),
    front: (st.front ?? 0.792) - fem * 0.004,
    temple: 0.776 - fem * 0.004,
    burn: st.burn ?? 0.738 + fem * 0.01,
    ear: st.ear ?? 0.75,
    nape: 0.668,
    kind: st.kind ?? 0,
  }
}

/** a compact copy of the body mesh with only the triangles a test accepts */
function subMesh(m: MeshData, keep: (a: number, b: number, c: number) => boolean): MeshData {
  const map = new Map<number, number>()
  const vert: number[] = [], uv: number[] = [], index: number[] = []
  const at = (r: number) => {
    let i = map.get(r)
    if (i === undefined) {
      i = vert.length
      map.set(r, i)
      vert.push(m.vert[r])
      uv.push(m.uv[r * 2], m.uv[r * 2 + 1])
    }
    return i
  }
  for (let i = 0; i < m.index.length; i += 3) {
    const a = m.index[i], b = m.index[i + 1], c = m.index[i + 2]
    if (keep(m.vert[a], m.vert[b], m.vert[c])) index.push(at(a), at(b), at(c))
  }
  return { vert: Uint16Array.from(vert), uv: Float32Array.from(uv), index: Uint16Array.from(index) }
}

const SHELL_GLSL = /* glsl */ `
uniform float uLayer, uLayers, uThick, uVol, uCurl, uGloss;
uniform vec3 uHair, uHair2;
`

function shellMaterial(st: Style, hl: Hairline, c1: THREE.Color, c2: THREE.Color, layer: number, layers: number, capped: boolean) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: st.gloss ? 0.32 : 0.55,
    sheen: 0.6,
    sheenRoughness: 0.45,
    sheenColor: c1.clone().lerp(new THREE.Color('#ffffff'), 0.35),
    clearcoat: st.gloss ? 0.4 * st.gloss : 0.05,
    clearcoatRoughness: 0.35,
  })
  const uniforms = {
    ...hairlineUniforms(hl),
    uLayer: { value: layer },
    uLayers: { value: layers },
    uThick: { value: shellThick(st, capped) },
    uVol: { value: capped ? 0 : st.vol ?? 0 },
    uCurl: { value: st.curl ?? 0 },
    uGloss: { value: st.gloss ?? 0 },
    uHair: { value: c1 },
    uHair2: { value: c2 },
  }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 rest;\nvarying vec3 vRest;\nvarying float vT;\n${SHELL_GLSL}\n${HAIRLINE_GLSL}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vRest = rest;
{
  vec3 p = rest;
  float f = 1.0;
  if (uVol == 1.0) f = 1.0 + 0.5 * smoothstep(0.79, 0.84, p.y) + 0.25 * smoothstep(0.0, 0.06, -p.x);
  if (uVol == 2.0) f = 1.0 + 3.2 * exp(-pow(p.z - 0.115, 2.0) / 0.0018 - pow(p.y - 0.835, 2.0) / 0.0011);
  if (uVol == 3.0) f = p.y > 0.79 ? clamp((0.888 - p.y) / uThick, 0.6, 6.0) : 0.55;
  if (uVol == 4.0) f = 0.35 + smoothstep(0.76, 0.84, p.y) * 0.9;
  if (uVol == 5.0) f = 1.0 + 0.6 * smoothstep(0.80, 0.85, p.y) * smoothstep(0.0, 0.08, p.z);
  float edge = smoothstep(0.0, 0.025, hairline(p));
  float base = uThick * f;
  if (uVol == 6.0) {
    // round volume: grow every point out to a sphere around the upper head
    vec3 c = uHC + vec3(0.0, 0.035, -0.012);
    base = max(0.006, uThick - length((p - c) * vec3(1.0, 0.92, 1.0)));
  }
  float off = base * (0.25 + 0.75 * edge) * ((uLayer + 0.5) / uLayers);
  vT = (uLayer + 0.5) / uLayers;
  transformed += objectNormal * (off + 0.0008);
}`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest;\nvarying float vT;\n${SHELL_GLSL}\n${NOISE}\n${HAIRLINE_GLSL}`)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
vec3 hp = vRest - uHC;
float phi = atan(hp.x, hp.z);
float el = hp.y;
float strand;
if (uCurl > 0.5) {
  vec3 q = vRest * 520.0;
  strand = sqNoise(q + vec3(sin(q.y * 0.6), cos(q.x * 0.6), 0.0) * 1.5) * 0.6 + sqNoise(vRest * 140.0) * 0.4;
} else {
  // long strands following the meridians from the crown
  strand = sqNoise(vec3(phi * 210.0 + sin(el * 90.0) * 0.8, el * 14.0, uLayer * 3.1)) * 0.65 + sqNoise(vec3(phi * 520.0, el * 30.0, 7.0)) * 0.35;
}
float hd = hairline(vRest);
float fade = smoothstep(-0.002, 0.007, hd + (sqNoise(vRest * 900.0) - 0.5) * 0.008);
if (uLayer > 0.5 && strand < vT * (uCurl > 0.5 ? 0.62 : 0.92) - (uVol == 6.0 ? 0.12 * (1.0 - vT) : 0.0)) discard;
if (fade < 0.5) discard;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  float tone = 0.78 + 0.44 * sqNoise(vec3(phi * 160.0, el * 8.0, 1.0));
  vec3 col = mix(uHair, uHair2, smoothstep(0.82, 0.70, vRest.y) * 0.0 + vT * 0.0 + smoothstep(0.80, 0.74, vRest.y));
  col *= tone * mix(0.6, 1.05, vT);
  diffuseColor.rgb = col;
}`,
      )
  }
  mat.customProgramCacheKey = () => 'sq-hairshell-v2'
  return mat
}

/** strand texture for cards, tubes and curtains: streaks along v, jagged tips at v = 1 */
const cardTex = new Map<string, THREE.CanvasTexture>()
function strandTexture(kind: 'straight' | 'braid' | 'dread') {
  const hit = cardTex.get(kind)
  if (hit) return hit
  const W = 256, H = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = 'rgb(150,150,150)'
  g.fillRect(0, 0, W, H)
  if (kind === 'straight') {
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * W
      const v = 90 + Math.random() * 160
      g.strokeStyle = `rgba(${v},${v},${v},0.55)`
      g.lineWidth = 0.6 + Math.random() * 1.4
      g.beginPath()
      g.moveTo(x, 0)
      g.bezierCurveTo(x + (Math.random() - 0.5) * 6, H * 0.3, x + (Math.random() - 0.5) * 10, H * 0.7, x + (Math.random() - 0.5) * 12, H)
      g.stroke()
    }
  } else {
    // braid: chevrons; dread: knotted segments
    for (let y = 0; y < H; y += kind === 'braid' ? 18 : 26) {
      for (const s of [-1, 1]) {
        const grd = g.createLinearGradient(0, y, 0, y + 18)
        grd.addColorStop(0, 'rgb(220,220,220)')
        grd.addColorStop(1, 'rgb(70,70,70)')
        g.fillStyle = grd
        g.beginPath()
        if (kind === 'braid') {
          g.moveTo(W / 2, y + 16)
          g.lineTo(W / 2 + s * W * 0.5, y)
          g.lineTo(W / 2 + s * W * 0.5, y + 9)
          g.lineTo(W / 2, y + 25)
        } else {
          g.ellipse(W / 2, y + 13, W * 0.5, 12, 0, 0, Math.PI * 2)
        }
        g.fill()
      }
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`
      g.fillRect(Math.random() * W, Math.random() * H, 2, 6)
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  cardTex.set(kind, t)
  return t
}

function tipAlpha() {
  const hit = cardTex.get('tips')
  if (hit) return hit
  const W = 256, H = 256
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, W, H)
  // v = 1 (canvas top after flip) is the tip: jagged strand ends
  for (let x = 0; x < W; x += 2) {
    const len = 20 + Math.random() * 70
    const grd = g.createLinearGradient(0, 0, 0, len)
    grd.addColorStop(0, '#000')
    grd.addColorStop(1, '#fff')
    g.fillStyle = grd
    g.fillRect(x, 0, 2, len)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  cardTex.set('tips', t)
  return t
}

export function addHair(ctx: Ctx) {
  const { data, avatar } = ctx
  const st = HAIR[avatar.hair] ?? HAIR['hair-side']
  if ((st.kind ?? 0) === 3) return
  const item = ITEM[avatar.hairColor] ?? { c: '#1B1922', c2: undefined }
  const c1 = new THREE.Color(item.c ?? '#1B1922')
  const c2 = new THREE.Color(item.c2 ?? item.c ?? '#1B1922')
  const hl = hairlineFor(ctx, avatar.hair)
  const capped = avatar.head !== 'head-none' && !!avatar.head

  // ------------------------------------------------ shells
  const B = data.base
  const scalp = subMesh(data.meshes.body, (a, b, c) => {
    for (const v of [a, b, c]) if (B[v * 3 + 1] > 0.6 && hairline(hl, B[v * 3], B[v * 3 + 1], B[v * 3 + 2]) > -0.012) return true
    return false
  })
  const layers = st.shells ?? 8
  for (let k = 0; k < layers; k++) {
    const mesh = ctx.skinned(scalp, ctx.track(shellMaterial(st, hl, c1, c2, k, layers, capped)))
    mesh.renderOrder = 3 + k
    mesh.name = 'hair'
  }

  // ------------------------------------------------ extras
  if (!st.extras) return
  const head = ctx.boneByName.get('head')!
  head.updateMatrixWorld(true)
  const radial = radialProfile(ctx)
  const card = (kind: 'straight' | 'braid' | 'dread', tips: boolean) =>
    ctx.track(
      new THREE.MeshPhysicalMaterial({
        color: c1,
        map: strandTexture(kind),
        alphaMap: tips ? tipAlpha() : null,
        alphaTest: tips ? 0.5 : 0,
        roughness: 0.5,
        sheen: 0.7,
        sheenRoughness: 0.4,
        sheenColor: c1.clone().lerp(new THREE.Color('#ffffff'), 0.4),
        side: THREE.DoubleSide,
      }),
    )
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    ctx.track(geo)
    const m = new THREE.Mesh(geo, mat)
    m.position.copy(head.worldToLocal(new THREE.Vector3()))
    head.add(m)
    m.name = 'hair'
    return m
  }
  const H = ctx.joint('head') // morphed head joint
  const cz = H.z + 0.02

  for (const e of st.extras) {
    if (e === 'curtain') {
      const drop = H.y - (st.drop ?? 0.2)
      const wrap = st.wrap ?? 1.1
      let top = 0
      for (const v of ctx.data.meshes.body.vert) top = Math.max(top, ctx.pos[v * 3 + 1])
      // under a hat the hair comes out below its rim
      const y0 = capped ? ctx.joint('eye.L').y + 0.03 : top - 0.012
      const nu = 64, nv = 56
      const pos: number[] = [], uv: number[] = [], idx: number[] = []
      const R = new Float32Array((nu + 1) * (nv + 1))
      for (let i = 0; i <= nu; i++) {
        const phi = Math.PI - (i / nu - 0.5) * 2 * (Math.PI - wrap)
        let prev = 0
        for (let j = 0; j <= nv; j++) {
          const y = y0 + (drop - y0) * (j / nv)
          // hair hangs: it never tucks back in under something it already passed over
          prev = Math.max(prev * (y < H.y - 0.1 ? 0.99 : 1), radial(phi, y, cz), 0.012)
          R[j * (nu + 1) + i] = prev
        }
      }
      // smooth across the curtain so the drape has no steps
      const W = nu + 1
      for (let pass = 0; pass < 8; pass++) {
        const C = R.slice()
        for (let j = 0; j <= nv; j++) {
          // the cap over the skull stays as measured; only the hanging part is smoothed
          if (y0 + (drop - y0) * (j / nv) > H.y - 0.02) continue
          for (let i = 0; i <= nu; i++) {
            const at = (a: number, b: number) => C[Math.min(nv, Math.max(0, b)) * W + Math.min(nu, Math.max(0, a))]
            const blur = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1) + 4 * at(i, j)) / 8
            R[j * W + i] = Math.max(at(i, j) * 0.985, blur)
          }
        }
      }
      for (let j = 0; j <= nv; j++) {
        const v = j / nv
        const y = y0 + (drop - y0) * v
        for (let i = 0; i <= nu; i++) {
          const u = i / nu
          const phi = Math.PI - (u - 0.5) * 2 * (Math.PI - wrap)
          // near the parting the curtain tucks under the scalp shells so its edge never shows
          const edge = (1 - Math.min(1, Math.min(u, 1 - u) / 0.14)) * Math.min(1, Math.max(0, (y - H.y + 0.02) / 0.06))
          const r = R[j * W + i] + 0.008 + st.thick * 0.5 + v * 0.008 - edge * (0.012 + st.thick * 0.5)
          pos.push(Math.sin(phi) * r, y, cz + Math.cos(phi) * r)
          uv.push(u * 6, v)
        }
      }
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const a = j * (nu + 1) + i
          idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2)
        }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.setIndex(idx)
      g.computeVertexNormals()
      place(g, card('straight', true))
    }
    if (e === 'pony') {
      const start = new THREE.Vector3(0, H.y + 0.085, cz - radial(Math.PI, H.y + 0.085, cz) - 0.004)
      const geos: THREE.BufferGeometry[] = []
      for (let n = 0; n < 16; n++) {
        const a = (n / 16) * Math.PI * 2
        const rr = n < 6 ? 0.006 : 0.013
        const ox = Math.cos(a) * rr, oz = Math.sin(a) * rr * 0.7
        const pts = [start.clone().add(new THREE.Vector3(ox * 0.6, 0, oz * 0.6))]
        const len = 7 + (n % 3)
        for (let k = 1; k <= len; k++) {
          const y = start.y - k * 0.04
          const spread = 1 + Math.sin((k / len) * Math.PI) * 0.9
          pts.push(new THREE.Vector3(ox * spread + Math.sin(k * 0.6 + n) * 0.003, y, cz - radial(Math.PI, y, cz) - 0.025 - Math.min(k, 2) * 0.01 + oz * spread))
        }
        geos.push(taperedTube(new THREE.CatmullRomCurve3(pts), 0.009, 0.0015, 32, 6))
      }
      place(mergeGeometries(geos), card('straight', false))
      geos.forEach((g) => g.dispose())
      const band = new THREE.TorusGeometry(0.016, 0.005, 8, 20)
      const b = place(band, ctx.track(new THREE.MeshStandardMaterial({ color: '#F498C3', roughness: 0.5 })))
      b.position.add(start.clone().add(new THREE.Vector3(0, -0.012, -0.012)))
      b.rotation.x = Math.PI / 2 - 0.4
    }
    if (e === 'bun' || e === 'spacebuns') {
      const spots = e === 'bun' ? [new THREE.Vector3(0, H.y + 0.14, cz - 0.07)] : [-1, 1].map((s) => new THREE.Vector3(s * 0.06, H.y + 0.135, cz - 0.01))
      for (const s of spots) {
        const g = new THREE.SphereGeometry(e === 'bun' ? 0.042 : 0.032, 24, 18)
        const uvs = g.attributes.uv
        for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * 4, uvs.getY(i))
        const m = place(g, card('braid', false))
        m.position.add(s)
      }
    }
    if (e === 'dreads' || e === 'braids') {
      // roots on real scalp vertices (behind the fringe so the face stays free), hanging down over the head
      const rnd = rng(7)
      const roots: number[] = []
      for (const v of scalp.vert) {
        const x = B[v * 3], y = B[v * 3 + 1], z = B[v * 3 + 2]
        if (hairline(hl, x, y, z) > 0.008 && z < 0.045 && y > 0.7) roots.push(v)
      }
      const n = e === 'dreads' ? 44 : 60
      const geos: THREE.BufferGeometry[] = []
      for (let k = 0; k < n && roots.length; k++) {
        const v = roots[Math.floor(rnd() * roots.length)]
        const p0 = new THREE.Vector3(ctx.pos[v * 3], ctx.pos[v * 3 + 1], ctx.pos[v * 3 + 2])
        const phi = Math.atan2(p0.x, p0.z - cz)
        const len = (e === 'dreads' ? 0.3 : 0.36) + rnd() * 0.06
        const pts = [p0.clone().addScaledVector(new THREE.Vector3(ctx.nrm[v * 3], ctx.nrm[v * 3 + 1], ctx.nrm[v * 3 + 2]), -0.002)]
        let r = Math.hypot(p0.x, p0.z - cz)
        for (let s = 1; s <= 8; s++) {
          const y = p0.y - (len * s) / 8
          r = Math.max(r, radial(phi, y, cz) + 0.01 + s * 0.0015)
          const ph = phi + (rnd() - 0.5) * 0.04
          pts.push(new THREE.Vector3(Math.sin(ph) * r, y, cz + Math.cos(ph) * r))
        }
        geos.push(taperedTube(new THREE.CatmullRomCurve3(pts), e === 'dreads' ? 0.0075 : 0.0055, 0.0035, 28, 7))
      }
      const merged = mergeGeometries(geos)
      geos.forEach((g) => g.dispose())
      place(merged, card(e === 'dreads' ? 'dread' : 'braid', false))
    }
  }
}

/** small deterministic random so a look renders the same every time */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** horizontal distance from the body axis at (phi, y): the shape the hair drapes over */
function radialProfile(ctx: Ctx) {
  const { pos, data } = ctx
  const BINS = 96, Y0 = 0.2, YS = 0.008, NY = 250
  const grid = new Float32Array(BINS * NY)
  const cz = ctx.joint('head').z + 0.02
  const add = (x: number, y: number, z: number, extra: number) => {
    const j = Math.round((y - Y0) / YS)
    if (j < 0 || j >= NY) return
    const phi = Math.atan2(x, z - cz)
    const i = ((Math.floor(((phi + Math.PI) / (2 * Math.PI)) * BINS) % BINS) + BINS) % BINS
    const r = Math.hypot(x, z - cz) + extra
    if (r > grid[j * BINS + i]) grid[j * BINS + i] = r
  }
  const arm = new Set<number>()
  data.bones.forEach((b, i) => /upperarm|lowerarm|wrist|hand|finger|thumb|metacarpal|index|middle|ring|pinky/.test(b.name) && arm.add(i))
  const onArm = (v: number) => {
    let best = 0
    for (let k = 1; k < 4; k++) if (data.skinWeight[v * 4 + k] > data.skinWeight[v * 4 + best]) best = k
    return arm.has(data.skinIndex[v * 4 + best])
  }
  for (const v of data.meshes.body.vert) if (!onArm(v)) add(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], 0)
  for (const v of data.meshes.tights.vert) if (!onArm(v)) add(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], 0.03)
  // fill empty bins, widen by one cell, then blur so single vertices don't poke out
  const at = (g: Float32Array, i: number, j: number) => g[Math.min(NY - 1, Math.max(0, j)) * BINS + (((i % BINS) + BINS) % BINS)]
  let g = grid.slice()
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < BINS; i++) {
      let r = 0
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) r = Math.max(r, at(grid, i + di, j + dj))
      g[j * BINS + i] = r
    }
  for (let pass = 0; pass < 4; pass++) {
    const c = g.slice()
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < BINS; i++) {
        const blur = (at(c, i - 1, j) + at(c, i + 1, j) + at(c, i, j - 1) + at(c, i, j + 1) + 4 * at(c, i, j)) / 8
        g[j * BINS + i] = Math.max(at(c, i, j) * 0.975, blur)
      }
  }
  return (phi: number, y: number, _cz: number) => {
    const fi = ((phi + Math.PI) / (2 * Math.PI)) * BINS - 0.5
    const fj = (y - Y0) / YS
    const i0 = Math.floor(fi), j0 = Math.floor(fj)
    const ti = fi - i0, tj = fj - j0
    return (
      (at(g, i0, j0) * (1 - ti) + at(g, i0 + 1, j0) * ti) * (1 - tj) +
      (at(g, i0, j0 + 1) * (1 - ti) + at(g, i0 + 1, j0 + 1) * ti) * tj
    )
  }
}

function taperedTube(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, segs: number, radial: number) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const c = curve.getPointAt(t)
    const r = r0 + (r1 - r0) * t
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c)
      p.setXYZ(k, v.x, v.y, v.z)
    }
  }
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 2, uv.getX(i) * 3)
  g.computeVertexNormals()
  return g
}

function mergeGeometries(gs: THREE.BufferGeometry[]) {
  let nv = 0, ni = 0
  for (const g of gs) {
    nv += g.attributes.position.count
    ni += g.index!.count
  }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni)
  let ov = 0, oi = 0
  for (const g of gs) {
    pos.set(g.attributes.position.array as Float32Array, ov * 3)
    nrm.set(g.attributes.normal.array as Float32Array, ov * 3)
    uv.set(g.attributes.uv.array as Float32Array, ov * 2)
    const gi = g.index!.array
    for (let i = 0; i < gi.length; i++) idx[oi + i] = gi[i] + ov
    ov += g.attributes.position.count
    oi += gi.length
  }
  const m = new THREE.BufferGeometry()
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  m.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  m.setIndex(new THREE.BufferAttribute(idx, 1))
  return m
}
