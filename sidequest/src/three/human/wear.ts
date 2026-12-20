/**
 * Real clothes, hair, shoes, brows and lashes: MakeHuman proxy meshes (CC0, packed by
 * scripts/build-wear.py) fitted to the morphed body, skinned to its skeleton and textured.
 * A proxy vertex is a weighted mix of three body vertices plus an offset that scales with the body.
 */
import * as THREE from 'three'
import catalog from './wear/catalog.json'
import { inflate, packedUrl } from './data'

const BIN = import.meta.glob('./wear/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const TEX = import.meta.glob('./wear/tex/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>

export type WearKind = 'hair' | 'outfits' | 'shoes' | 'hats' | 'eyebrows' | 'eyelashes'
export interface WearInfo {
  kind: WearKind
  diffuse: string | null
  normal: string | null
  dye: string | null
  alpha: string | null
  roughness: number | null
  doubleSided: boolean
  /** hair: mean linear luminance of its texture */
  luma?: number | null
}
export const WEAR = catalog.items as unknown as Record<string, WearInfo>
/** a real eye photo, cropped round its iris (see scripts/build-wear.py) */
export const EYE_PHOTO = (catalog as { eye?: string }).eye
export const SKINS = catalog.skins as Record<string, { diffuse: string; average: string }>

export interface Proxy {
  id: string
  verts: number
  scale: ([number, number, number] | null)[]
  refs: Uint16Array
  w: Float32Array
  off: Float32Array
  /** render vertex → proxy vertex */
  vmap: Uint16Array
  uv: Float32Array
  index: Uint16Array | Uint32Array
  /** packed body vertices hidden under this piece */
  del: Uint16Array
}

type Chunk = { o: number; n: number; t: string }
function view(buf: ArrayBuffer, base: number, c: Chunk) {
  const o = base + c.o
  if (c.t === '<f4') return new Float32Array(buf.slice(o, o + c.n * 4))
  if (c.t === '<u4') return new Uint32Array(buf.slice(o, o + c.n * 4))
  return new Uint16Array(buf.slice(o, o + c.n * 2))
}

export function parseProxy(buf: ArrayBuffer): Proxy {
  const hl = new DataView(buf).getUint32(0, true)
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)))
  const b = 4 + hl
  const uvq = view(buf, b, h.uv) as Uint16Array
  const uv = new Float32Array(uvq.length)
  for (let i = 0; i < uv.length; i++) uv[i] = uvq[i] / 65535
  const gaps = view(buf, b, h.del) as Uint16Array
  const del = new Uint16Array(gaps.length)
  let acc = 0
  for (let i = 0; i < gaps.length; i++) del[i] = acc += gaps[i]
  return {
    id: h.id, verts: h.verts, scale: h.scale,
    refs: view(buf, b, h.refs) as Uint16Array,
    w: view(buf, b, h.w) as Float32Array,
    off: view(buf, b, h.off) as Float32Array,
    vmap: view(buf, b, h.vmap) as Uint16Array,
    uv, index: view(buf, b, h.index) as Uint16Array | Uint32Array, del,
  }
}

const proxies = new Map<string, Promise<Proxy>>()
export function loadProxy(id: string): Promise<Proxy> {
  let p = proxies.get(id)
  if (!p) {
    const url = BIN[`./wear/${id}.bin`]
    if (!url) return Promise.reject(new Error('unknown wear ' + id))
    p = fetch(packedUrl(url))
      .then((r) => {
        if (!r.ok) throw new Error(id + ' ' + r.status)
        return inflate(r)
      })
      .then(parseProxy)
    p.catch(() => proxies.delete(id))
    proxies.set(id, p)
  }
  return p
}

const textures = new Map<string, Promise<THREE.Texture>>()
export function loadTexture(name: string, color = true): Promise<THREE.Texture> {
  let t = textures.get(name)
  if (!t) {
    const url = TEX[`./wear/tex/${name}`]
    if (!url) return Promise.reject(new Error('unknown texture ' + name))
    t = new THREE.TextureLoader().loadAsync(url).then((tex) => {
      tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
      tex.anisotropy = 4
      return tex
    })
    t.catch(() => textures.delete(name))
    textures.set(name, t)
  }
  return t
}

/** everything one character needs, loaded */
export interface WearSet {
  proxies: Map<string, Proxy>
  tex: Map<string, THREE.Texture>
}

export async function loadWear(ids: string[], skin: string): Promise<WearSet> {
  const names: [string, boolean][] = [[SKINS[skin].diffuse, true]]
  if (EYE_PHOTO) names.push([EYE_PHOTO, true])
  for (const id of ids) {
    const w = WEAR[id]
    if (w.diffuse) names.push([w.diffuse, true])
    if (w.dye) names.push([w.dye, false])
    if (w.normal) names.push([w.normal, false])
  }
  const [ps, ts] = await Promise.all([
    Promise.all(ids.map(loadProxy)),
    Promise.all(names.map(([n, c]) => loadTexture(n, c))),
  ])
  return { proxies: new Map(ps.map((p) => [p.id, p])), tex: new Map(names.map(([n], i) => [n, ts[i]])) }
}

/** proxy vertex positions on a body (packed positions in metres) */
export function fitProxy(px: Proxy, pos: ArrayLike<number>) {
  const s = [0, 1, 2].map((n) => {
    const e = px.scale[n]
    return e ? Math.abs(pos[e[0] * 3 + n] - pos[e[1] * 3 + n]) / e[2] : 0.1
  })
  const out = new Float32Array(px.verts * 3)
  for (let i = 0; i < px.verts; i++) {
    const a = px.refs[i * 3] * 3, b = px.refs[i * 3 + 1] * 3, c = px.refs[i * 3 + 2] * 3
    const wa = px.w[i * 3], wb = px.w[i * 3 + 1], wc = px.w[i * 3 + 2]
    for (let n = 0; n < 3; n++) out[i * 3 + n] = wa * pos[a + n] + wb * pos[b + n] + wc * pos[c + n] + px.off[i * 3 + n] * s[n]
  }
  return out
}

/** bone weights of a proxy vertex: blend of its three reference vertices, top four kept */
export function proxySkin(px: Proxy, skinIndex: Uint8Array, skinWeight: Uint8Array) {
  const SI = new Uint16Array(px.verts * 4), SW = new Float32Array(px.verts * 4)
  const acc = new Map<number, number>()
  for (let i = 0; i < px.verts; i++) {
    acc.clear()
    for (let k = 0; k < 3; k++) {
      const v = px.refs[i * 3 + k], w = px.w[i * 3 + k]
      for (let j = 0; j < 4; j++) {
        const bw = skinWeight[v * 4 + j]
        if (bw) acc.set(skinIndex[v * 4 + j], (acc.get(skinIndex[v * 4 + j]) ?? 0) + (w * bw) / 255)
      }
    }
    const top = [...acc].sort((x, y) => y[1] - x[1]).slice(0, 4)
    const sum = top.reduce((t, x) => t + x[1], 0) || 1
    top.forEach(([b, w], j) => {
      SI[i * 4 + j] = b
      SW[i * 4 + j] = w / sum
    })
    if (!top.length) SW[i * 4] = 1
  }
  return { SI, SW }
}

/** smooth normals over proxy vertices (seams share them) */
export function proxyNormals(px: Proxy, P: Float32Array) {
  const n = new Float32Array(px.verts * 3)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const idx = px.index, vm = px.vmap
  for (let i = 0; i < idx.length; i += 3) {
    const i0 = vm[idx[i]] * 3, i1 = vm[idx[i + 1]] * 3, i2 = vm[idx[i + 2]] * 3
    a.set(P[i1] - P[i0], P[i1 + 1] - P[i0 + 1], P[i1 + 2] - P[i0 + 2])
    b.set(P[i2] - P[i0], P[i2 + 1] - P[i0 + 1], P[i2 + 2] - P[i0 + 2])
    c.crossVectors(a, b)
    for (const j of [i0, i1, i2]) {
      n[j] += c.x
      n[j + 1] += c.y
      n[j + 2] += c.z
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    n[i] /= l
    n[i + 1] /= l
    n[i + 2] /= l
  }
  return n
}

export interface DyeOpts {
  map: THREE.Texture | null
  dye?: THREE.Texture | null
  normal?: THREE.Texture | null
  /** recolour: dye luminance × tint, mixed in by tintK */
  tint?: THREE.Color
  tintK?: number
  /** tint only above this rest-space height (the rest below keeps its own texture) */
  splitY?: number
  roughness?: number
  alpha?: boolean
  doubleSided?: boolean
  /** colour from the texture's luminance only (brows, lashes) */
  lumaOnly?: boolean
  /** keep the texture's own light and dark (hair strands): its mean luminance, recoloured to the tint */
  detail?: number
  /** lashes: the lower ones (below this rest height) fainter than the upper */
  fadeBelow?: number
  /** cut a style down (rest space): keep only a strip |x| < halfX (mohawk), only above minY (fade) */
  clip?: { halfX?: number; minY?: number }
  /** hair: strands flow out from this rest-space crown point; lit with a strand highlight, not a plastic sheen */
  crown?: THREE.Vector3
}

/** material for a worn piece: its texture, optionally recoloured through the dye mask */
export function dyeMaterial(o: DyeOpts) {
  const mat = new THREE.MeshStandardMaterial({
    map: o.map,
    normalMap: o.normal ?? null,
    roughness: o.roughness ?? 0.8,
    metalness: 0,
    side: o.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    alphaTest: o.alpha ? 0.45 : 0,
    transparent: false,
  })
  if (o.normal) mat.normalScale.set(0.8, 0.8)
  // hair: no broad mirror sheen from the room light (it greys dark hair at grazing angles); the strand lobes light it
  if (o.crown) mat.envMapIntensity = 0.3
  const tint = o.tint ?? new THREE.Color(1, 1, 1)
  const uniforms = {
    uDye: { value: o.dye ?? o.map },
    uTint: { value: tint },
    uTintK: { value: o.tint ? o.tintK ?? 1 : 0 },
    uSplit: { value: o.splitY ?? -10 },
    uLuma: { value: o.lumaOnly ? 1 : 0 },
    uFade: { value: o.fadeBelow ?? -10 },
    uClip: { value: new THREE.Vector2(o.clip?.halfX ?? 10, o.clip?.minY ?? -10) },
    uMean: { value: o.detail ? Math.max(0.002, o.detail) : 0 },
    uCrown: { value: o.crown ?? new THREE.Vector3() },
    uStrand: { value: o.crown ? 1 : 0 },
  }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform sampler2D uDye;\nuniform vec3 uTint;\nuniform float uTintK, uSplit, uLuma, uMean, uFade, uStrand;\nuniform vec2 uClip;\nuniform vec3 uCrown;\nfloat gS = 1.0;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
if (abs(vRest.x) > uClip.x || vRest.y < uClip.y) discard;
{
  float g = dot(texture2D(uDye, vMapUv).rgb, vec3(0.299, 0.587, 0.114));
  float k = uTintK * smoothstep(uSplit - 0.01, uSplit + 0.01, vRest.y);
  // dye masks are mid-grey: lift them so the tint reads at its own brightness
  vec3 dyed = uTint * clamp(g * 1.25, 0.0, 1.2);
  if (uLuma > 0.5) dyed = uTint * (0.55 + g * 0.6);
  if (uMean > 0.0) {
    // strand by strand: the texture's own light and dark around its mean, on the tint
    float s = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) / uMean;
    // the see-through tips carry the texture's pale card colour: keep them at the hair's own tone
    s = mix(min(s, 1.0), s, smoothstep(0.25, 0.75, diffuseColor.a));
    gS = s;
    dyed = uTint * clamp(0.25 + s * 0.75, 0.0, 2.5) + max(uTint, vec3(0.006)) * 0.4 * clamp(s - 1.0, 0.0, 2.0);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, dyed, k);
  if (uFade > -5.0) diffuseColor.a *= mix(0.4, 1.0, smoothstep(uFade - 0.004, uFade + 0.001, vRest.y));
}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
if (uStrand > 0.5) {
  // two shifted strand lobes (Kajiya-Kay): a narrow pale one and a wide one in the hair's own colour,
  // running across the strands, broken up by the strands' own light and dark
  vec3 Nn = normalize(normal);
  vec3 V = normalize(vViewPosition);
  vec3 D = (viewMatrix * vec4(vRest - uCrown, 0.0)).xyz;
  vec3 T = normalize(D - Nn * dot(D, Nn) + vec3(0.0, -1e-4, 0.0));
  vec3 L = normalize(vec3(0.45, 0.7, 0.55));
  vec3 H = normalize(L + V);
  float t1 = dot(normalize(T + Nn * 0.1), H), t2 = dot(normalize(T - Nn * 0.15), H);
  float s1 = pow(sqrt(max(0.0, 1.0 - t1 * t1)), 90.0), s2 = pow(sqrt(max(0.0, 1.0 - t2 * t2)), 22.0);
  float lit = clamp(dot(Nn, L) * 0.5 + 0.5, 0.0, 1.0);
  float brk = clamp(0.35 + gS * 0.65, 0.0, 1.3);
  // the plain GGX sheen greys dark hair where cards face the light: the strand lobes replace most of it
  reflectedLight.directSpecular *= 0.25;
  reflectedLight.directSpecular += (vec3(0.07) * s1 + diffuseColor.rgb * 0.5 * s2) * lit * brk;
}`,
      )
  }
  mat.customProgramCacheKey = () => 'sq-dye-v6'
  return mat
}
