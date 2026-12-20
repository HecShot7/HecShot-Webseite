/**
 * Assembles the realistic character: morphed MakeHuman body on a skeleton, skin shader
 * (lips, brows, stubble, make-up), eyes, lashes, clothes, hair and accessories.
 */
import * as THREE from 'three'
import { morph, type HumanData, type MeshData } from './data'
import { shapeWeights } from './weights'
import { paintArm } from '../paint'
import { skinMaterial, eyeMaterial, lashMaterial, type SkinOpts } from './materials'
import { ITEM, type AvatarConfig } from '../../game/wardrobe'
import type { Look } from '../../game/look'
import { addClothes, cutUniforms } from './clothes'
import { addHair, hairlineFor } from './hair'
import { hairlineUniforms } from './hairline'
import { addAccessories } from './accessories'
import { fitProxy, proxyNormals, proxySkin, dyeMaterial, EYE_PHOTO, SKINS, WEAR, type Proxy, type WearSet } from './wear'
import type { Selection } from './outfit'

export interface HumanRig {
  root: THREE.Group
  height: number
  headY: number
  animate(t: number, dt: number): void
  dispose(): void
}

export interface Ctx {
  data: HumanData
  /** morphed packed positions (metres, feet on y = 0 after placement) */
  pos: Float32Array
  /** per packed vertex normals */
  nrm: Float32Array
  bones: THREE.Bone[]
  boneByName: Map<string, THREE.Bone>
  skeleton: THREE.Skeleton
  root: THREE.Group
  /** joint position (rest, after morph) by bone name */
  joint(name: string): THREE.Vector3
  /** joint position on the unmorphed base mesh (the space of the 'rest' attribute) */
  restJoint(name: string): THREE.Vector3
  /** garment cut uniforms shared by skin and clothes */
  cut: Record<string, THREE.IUniform>
  track<T extends { dispose(): void }>(x: T): T
  /** builds a skinned mesh of a subset of packed vertices */
  skinned(mesh: MeshData, mat: THREE.Material, opts?: { offset?: (i: number) => number; tris?: Uint16Array | Uint32Array }): THREE.SkinnedMesh
  /** builds a skinned mesh of a fitted proxy (clothes, hair, brows…) */
  proxy(px: Proxy, mat: THREE.Material, push?: number): THREE.SkinnedMesh
  /** real meshes worn, when loaded */
  sel?: Selection
  /** fitted hair mesh points (rest pose), for hats */
  hairPts?: Float32Array
  /** the worn hair mesh's geometry (bind pose), so hats can press the hair under them flat */
  hairGeo?: THREE.BufferGeometry
  avatar: AvatarConfig
  look: Look
  sex: number
}

const it = (id: string) => ITEM[id] ?? { c: undefined, c2: undefined }

/** area-weighted vertex normals over every mesh (meshes never share packed vertices) */
function normals(data: HumanData, pos: Float32Array) {
  const n = new Float32Array(data.n * 3)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (const m of Object.values(data.meshes)) {
    const idx = m.index, vv = m.vert
    for (let i = 0; i < idx.length; i += 3) {
      const i0 = vv[idx[i]] * 3, i1 = vv[idx[i + 1]] * 3, i2 = vv[idx[i + 2]] * 3
      a.set(pos[i1] - pos[i0], pos[i1 + 1] - pos[i0 + 1], pos[i1 + 2] - pos[i0 + 2])
      b.set(pos[i2] - pos[i0], pos[i2 + 1] - pos[i0 + 1], pos[i2 + 2] - pos[i0 + 2])
      c.crossVectors(a, b)
      for (const j of [i0, i1, i2]) {
        n[j] += c.x
        n[j + 1] += c.y
        n[j + 2] += c.z
      }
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

/** expressions from the "eyes" item: upper lid L/R (0 open … 1 closed), smile L/R, brow */
const EXPR: Record<string, { lid: [number, number]; smile: [number, number]; low?: number }> = {
  'eyes-classic': { lid: [0.12, 0.12], smile: [0.1, 0.1] },
  'eyes-happy': { lid: [0.22, 0.22], smile: [0.75, 0.75], low: 0.35 },
  'eyes-chill': { lid: [0.42, 0.42], smile: [0.2, 0.2] },
  'eyes-focus': { lid: [0.28, 0.28], smile: [0, 0], low: 0.3 },
  'eyes-smirk': { lid: [0.14, 0.2], smile: [0.75, -0.05] },
  'eyes-wink': { lid: [0.12, 1], smile: [0.45, 0.6], low: 0.3 },
  'eyes-boss': { lid: [0.3, 0.3], smile: [0.05, 0.05] },
  'eyes-star': { lid: [0.05, 0.05], smile: [0.35, 0.35] },
  'eyes-neon': { lid: [0.18, 0.18], smile: [0.2, 0.2] },
}

export function buildHuman(data: HumanData, avatar: AvatarConfig, look: Look, wear?: { set: WearSet; sel: Selection }): HumanRig {
  const disposables: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x)
  const shape = shapeWeights(avatar, look)
  const pos = morph(data, shape.weights)

  // stand on the floor, apply height
  let minY = Infinity
  const body = data.meshes.body
  for (let i = 0; i < body.vert.length; i++) minY = Math.min(minY, pos[body.vert[i] * 3 + 1])
  for (let i = 0; i < data.n; i++) {
    pos[i * 3] *= shape.scale
    pos[i * 3 + 1] = (pos[i * 3 + 1] - minY) * shape.scale
    pos[i * 3 + 2] *= shape.scale
  }
  const nrm = normals(data, pos)

  const mean = (ids: Uint16Array, src: ArrayLike<number> = pos) => {
    const v = new THREE.Vector3()
    for (const i of ids) v.add(new THREE.Vector3(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]))
    return v.divideScalar(ids.length)
  }

  // skeleton: one bone per kept MakeHuman bone, identity orientation, at its head joint
  const root = new THREE.Group()
  const heads = data.bones.map((b) => mean(b.head))
  const byName = new Map<string, number>(data.bones.map((b, i) => [b.name, i]))
  // lids pivot around the eye centre so they slide over the eyeball
  const eyeC: Record<string, THREE.Vector3> = { L: heads[byName.get('eye.L')!], R: heads[byName.get('eye.R')!] }
  for (const s of ['L', 'R']) for (const b of [`orbicularis03.${s}`, `orbicularis04.${s}`]) heads[byName.get(b)!] = eyeC[s].clone()
  const bones = data.bones.map((b, i) => {
    const bone = new THREE.Bone()
    bone.name = b.name
    const h = heads[i]
    if (b.parent >= 0) bone.position.copy(h).sub(heads[b.parent])
    else bone.position.copy(h)
    return bone
  })
  data.bones.forEach((b, i) => b.parent >= 0 && bones[b.parent].add(bones[i]))
  const rootBone = bones[0]
  root.add(rootBone)
  root.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(bones)
  const boneByName = new Map(bones.map((b) => [b.name, b]))
  const rest = new Map(bones.map((b) => [b.name, { p: b.position.clone(), q: b.quaternion.clone() }]))

  const skinned: Ctx['skinned'] = (m, mat, opts = {}) => {
    const g = new THREE.BufferGeometry()
    const nv = m.vert.length
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4)
    for (let i = 0; i < nv; i++) {
      const v = m.vert[i]
      const off = opts.offset ? opts.offset(v) : 0
      for (let c = 0; c < 3; c++) {
        P[i * 3 + c] = pos[v * 3 + c] + nrm[v * 3 + c] * off
        N[i * 3 + c] = nrm[v * 3 + c]
      }
      for (let k = 0; k < 4; k++) {
        SI[i * 4 + k] = data.skinIndex[v * 4 + k]
        SW[i * 4 + k] = data.skinWeight[v * 4 + k] / 255
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4))
    // rest position (base mesh, unmorphed) lets shaders place brows, stubble, cuts…
    const R = new Float32Array(nv * 3)
    for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) R[i * 3 + c] = data.base[m.vert[i] * 3 + c]
    g.setAttribute('rest', new THREE.BufferAttribute(R, 3))
    g.setIndex(new THREE.BufferAttribute(opts.tris ?? m.index, 1))
    track(g)
    const mesh = new THREE.SkinnedMesh(g, mat)
    mesh.frustumCulled = false
    mesh.bind(skeleton, new THREE.Matrix4())
    root.add(mesh)
    return mesh
  }

  const proxy: Ctx['proxy'] = (px, mat, push = 0) => {
    const P = fitProxy(px, pos)
    const R = fitProxy(px, data.base)
    const PN = proxyNormals(px, P)
    const { SI, SW } = proxySkin(px, data.skinIndex, data.skinWeight)
    const nv = px.vmap.length
    const pp = new Float32Array(nv * 3), nn = new Float32Array(nv * 3), rr = new Float32Array(nv * 3)
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4)
    for (let i = 0; i < nv; i++) {
      const v = px.vmap[i]
      for (let c = 0; c < 3; c++) {
        nn[i * 3 + c] = PN[v * 3 + c]
        pp[i * 3 + c] = P[v * 3 + c] + PN[v * 3 + c] * push
        rr[i * 3 + c] = R[v * 3 + c]
      }
      for (let k = 0; k < 4; k++) {
        si[i * 4 + k] = SI[v * 4 + k]
        sw[i * 4 + k] = SW[v * 4 + k]
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pp, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(px.uv, 2))
    g.setAttribute('rest', new THREE.BufferAttribute(rr, 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4))
    g.setIndex(new THREE.BufferAttribute(px.index, 1))
    if ((mat as THREE.MeshStandardMaterial).normalMap) g.computeTangents()
    track(g)
    const mesh = new THREE.SkinnedMesh(g, mat)
    mesh.frustumCulled = false
    mesh.bind(skeleton, new THREE.Matrix4())
    root.add(mesh)
    return mesh
  }

  const ctx: Ctx = {
    data, pos, nrm, bones, boneByName, skeleton, root, track, skinned, proxy, avatar, look, sex: shape.sex, sel: wear?.sel,
    joint: (name) => heads[byName.get(name)!].clone(),
    restJoint: (name) => mean(data.bones[byName.get(name)!].head, data.base),
    cut: {},
  }
  ctx.cut = cutUniforms(ctx)

  // ---------------------------------------------------------------- skin
  const skinC = it(avatar.skin).c ?? '#C98F6B'
  const mk = it(avatar.makeup)
  const hairC = it(avatar.hairColor).c ?? '#1B1922'
  // rest-space landmarks for the shader
  const restEye = (s: string) => mean(data.bones[byName.get(`eye.${s}`)!].head, data.base)
  const so: SkinOpts = {
    skin: skinC,
    eyeL: restEye('L'),
    eyeR: restEye('R'),
    brows: avatar.brows,
    browColor: hairC,
    beard: avatar.beard,
    beardColor: hairC,
    makeup: avatar.makeup,
    makeupColor: mk.c,
    marks: avatar.marks,
    hair: avatar.hair,
    sex: shape.sex,
    armS: ctx.restJoint('upperarm01.L'),
    armW: ctx.restJoint('wrist.L'),
  }
  if (wear) {
    const sk = SKINS[wear.sel.skin]
    so.map = wear.set.tex.get(sk.diffuse)
    // the palette is made for flat 2D art: under lights and filmic tone mapping it needs more colour
    const hsl = { h: 0, s: 0, l: 0 }
    new THREE.Color(wear.sel.skinColor).getHSL(hsl)
    const want = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.35), hsl.l * 0.94)
    const avg = new THREE.Color(sk.average)
    // tint the photo towards the chosen tone; never brighter than the photo itself (that washes it out)
    const r = new THREE.Vector3(want.r / avg.r, want.g / avg.g, want.b / avg.b)
    const lum = r.x * 0.2126 + r.y * 0.7152 + r.z * 0.0722
    if (lum > 0.92) r.multiplyScalar(0.92 / lum)
    so.mapTint = wear.sel.skinTint
      ? new THREE.Color(...wear.sel.skinTint)
      : new THREE.Color(THREE.MathUtils.clamp(r.x, 0.2, 1.15), THREE.MathUtils.clamp(r.y, 0.2, 1.15), THREE.MathUtils.clamp(r.z, 0.2, 1.15))
    so.noBrows = true
    so.noCut = true
    so.scalp = (!wear.sel.hair || !!wear.sel.hairClip) && avatar.hair !== 'hair-none'
  }
  if (avatar.tattoo && avatar.tattoo !== 'tat-none') {
    const tex = track(new THREE.CanvasTexture(paintArm(null, avatar.tattoo, it(avatar.tattoo).c)))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.RepeatWrapping
    so.tattoo = tex
  }
  const skinMat = track(skinMaterial(so, ctx.cut, hairlineUniforms(hairlineFor(ctx, avatar.hair))))
  // lip mask as a vertex attribute
  // body faces under worn clothes are hidden (MakeHuman's delete lists), so nothing pokes through
  let bodyTris: Uint16Array | undefined
  if (wear) {
    const hide = new Uint8Array(data.n)
    for (const id of [wear.sel.outfit, wear.sel.shoes, wear.sel.hat]) {
      const px = id && wear.set.proxies.get(id)
      if (px) for (const v of px.del) hide[v] = 1
    }
    const keep: number[] = []
    for (let i = 0; i < body.index.length; i += 3) {
      const a = body.vert[body.index[i]], b = body.vert[body.index[i + 1]], c = body.vert[body.index[i + 2]]
      if (!(hide[a] && hide[b] && hide[c])) keep.push(body.index[i], body.index[i + 1], body.index[i + 2])
    }
    bodyTris = new Uint16Array(keep)
  }
  const bodyMesh = skinned(body, skinMat, { tris: bodyTris })
  const lip = new Float32Array(body.vert.length)
  for (let i = 0; i < lip.length; i++) lip[i] = data.lip[body.vert[i]] / 255
  bodyMesh.geometry.setAttribute('lip', new THREE.BufferAttribute(lip, 1))
  const hp = wear?.sel.hair ? wear.set.proxies.get(wear.sel.hair) : undefined
  const hpts = hp && wear ? opaqueHair(hp, fitProxy(hp, pos), wear.set.tex.get(WEAR[hp.id]?.diffuse ?? ''), wear.sel.hairClip && fitProxy(hp, data.base), wear.sel.hairClip) : undefined
  bodyMesh.geometry.setAttribute('hcov', new THREE.BufferAttribute(hpts ? hairCover(ctx, body.vert, hpts) : new Float32Array(body.vert.length), 1))
  bodyMesh.name = 'body'

  // ---------------------------------------------------------------- eyes, lashes, teeth
  const eyeItem = it(avatar.eyeColor)
  const iris = avatar.eyes === 'eyes-neon' ? '#F498C3' : eyeItem.c ?? '#6B4128'
  for (const s of ['L', 'R'] as const) {
    const c = eyeC[s]
    const r = 0.0122 * shape.scale * (1 + Math.max(-0.3, Math.min(0.3, (look.eyeSize ?? 0) * 0.08)))
    const mat = track(eyeMaterial(s === 'L' ? iris : eyeItem.c2 ?? iris, avatar.eyes === 'eyes-neon' || avatar.eyes === 'eyes-star', EYE_PHOTO ? (wear?.set.tex.get(EYE_PHOTO)?.image as CanvasImageSource | undefined) : undefined))
    const geo = track(new THREE.SphereGeometry(r, 40, 28))
    // planar front projection so the iris sits on +z
    const p = geo.attributes.position
    const uv = geo.attributes.uv
    for (let i = 0; i < p.count; i++) {
      // the back half takes the sclera at the picture's rim
      const x = p.getX(i) / r, y = p.getY(i) / r, back = p.getZ(i) < 0
      const k = back ? 0.98 / Math.max(1e-6, Math.hypot(x, y)) : 1
      uv.setXY(i, x * k * 0.5 + 0.5, y * k * 0.5 + 0.5)
    }
    const eye = new THREE.Mesh(geo, mat)
    const bone = boneByName.get(`eye.${s}`)!
    bone.updateMatrixWorld(true)
    eye.position.copy(bone.worldToLocal(c.clone().add(new THREE.Vector3(0, 0, -0.0012))))
    // a slight outward gaze like real eyes
    eye.rotation.y = (s === 'L' ? 1 : -1) * 0.06
    bone.add(eye)
  }
  if (!wear) {
    skinned(data.meshes.lashesUp, track(lashMaterial(so.eyeL, so.eyeR, 1))).renderOrder = 2
    skinned(data.meshes.lashesLow, track(lashMaterial(so.eyeL, so.eyeR, 0.45))).renderOrder = 2
  }

  // ---------------------------------------------------------------- outfit, hair, accessories
  if (wear) {
    addWear(ctx, wear.set, wear.sel, hairC)
    if (avatar.hair === 'hair-mohawk') addHair(ctx)
  }
  else {
    addClothes(ctx)
    addHair(ctx)
  }
  addAccessories(wear?.sel.hat ? { ...ctx, avatar: { ...avatar, head: 'head-none' } } : ctx)

  // ---------------------------------------------------------------- pose + expression
  const expr = EXPR[avatar.eyes] ?? EXPR['eyes-classic']
  const B = (n: string) => boneByName.get(n)!
  const pose = (t: number, breathe: number, blink: number) => {
    for (const b of bones) {
      const r = rest.get(b.name)!
      b.position.copy(r.p)
      b.quaternion.copy(r.q)
    }
    const e = new THREE.Euler()
    const rot = (n: string, x: number, y: number, z: number) => {
      const b = boneByName.get(n)
      if (!b) return
      b.quaternion.multiply(new THREE.Quaternion().setFromEuler(e.set(x, y, z)))
    }
    // relaxed stance: arms down from the A-pose, slight elbow bend
    for (const [s, k] of [['L', 1], ['R', -1]] as const) {
      rot(`clavicle.${s}`, 0, 0, -k * 0.06)
      rot(`upperarm01.${s}`, 0.06, k * 0.05, -k * (0.62 + breathe * 0.012))
      rot(`lowerarm01.${s}`, 0, -k * 0.12, -k * 0.08)
      rot(`wrist.${s}`, 0, -k * 0.15, -k * 0.05)
      rot(`upperleg01.${s}`, 0, 0, -k * 0.05)
      rot(`lowerleg01.${s}`, 0, 0, k * 0.012)
      rot(`foot.${s}`, 0, 0, k * 0.038)
      // lids: upper closes downwards, lower rises a little with a smile
      const lid = Math.min(1, (expr.lid[s === 'L' ? 0 : 1]) + blink * (1 - expr.lid[s === 'L' ? 0 : 1]))
      rot(`orbicularis03.${s}`, lid * 0.62, 0, 0)
      rot(`orbicularis04.${s}`, -((expr.low ?? 0) * 0.16 + blink * 0.05), 0, 0)
      // smile: mouth corners up and back
      const sm = expr.smile[s === 'L' ? 0 : 1]
      const corner = B(`risorius03.${s}`)
      corner.position.add(new THREE.Vector3(k * sm * 0.0045, sm * 0.0075, -Math.abs(sm) * 0.0035))
      const cheek = boneByName.get(`levator06.${s}`)
      cheek?.position.add(new THREE.Vector3(k * Math.max(0, sm) * 0.001, Math.max(0, sm) * 0.0035, Math.max(0, sm) * 0.0015))
    }
    rot('spine02', breathe * 0.006, 0, 0)
    rot('neck02', Math.sin(t * 0.7) * 0.015, Math.sin(t * 0.45) * 0.05, 0)
    rot('head', Math.sin(t * 0.6 + 1) * 0.01, Math.sin(t * 0.37) * 0.04, Math.sin(t * 0.29) * 0.012)
    root.updateMatrixWorld(true)
  }
  pose(0, 0, 0)
  // everything opaque casts and takes the key light's shadow; the soft see-through passes only take it
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const m = o.material as THREE.Material
    o.receiveShadow = true
    o.castShadow = !m.transparent
  })

  const headY = ctx.joint('head').y + 0.09 * shape.scale
  let nextBlink = 1.5
  let blinkT = -1
  return {
    root,
    height: headY + 0.03,
    headY,
    animate(t, dt) {
      if (t > nextBlink && blinkT < 0) blinkT = 0
      let blink = 0
      if (blinkT >= 0) {
        blinkT += dt / 0.17
        blink = blinkT < 0.5 ? blinkT * 2 : Math.max(0, 2 - blinkT * 2)
        if (blinkT >= 1) {
          blinkT = -1
          nextBlink = t + 2.2 + Math.random() * 3.5
        }
      }
      pose(t, Math.sin(t * 1.5), blink)
    },
    dispose() {
      for (const d of disposables) d.dispose()
      skeleton.dispose()
    },
  }
}

/** the real meshes: outfit, shoes, hat, hair, brows, lashes */
function addWear(ctx: Ctx, set: WearSet, sel: Selection, hairC: string) {
  const tex = (n: string | null) => (n ? set.tex.get(n) ?? null : null)
  const piece = (id: string | undefined, o: Partial<Parameters<typeof dyeMaterial>[0]> = {}, push = 0, soft: 'none' | 'edge' | 'only' = 'none') => {
    const px = id && set.proxies.get(id)
    if (!id || !px) return
    const w = WEAR[id]
    const mat = ctx.track(dyeMaterial({
      map: tex(w.diffuse), dye: tex(w.dye), normal: tex(w.normal), roughness: w.roughness ?? 0.8,
      alpha: w.alpha !== 'opaque', doubleSided: w.doubleSided, ...o,
    }))
    const mesh = ctx.proxy(px, mat, push)
    mesh.name = id
    // soft strands: a blended pass draws the see-through ends the alpha test cut away
    if (soft !== 'none') {
      const blend = ctx.track(mat.clone())
      blend.onBeforeCompile = mat.onBeforeCompile
      blend.customProgramCacheKey = mat.customProgramCacheKey
      blend.alphaTest = 0.02
      blend.transparent = true
      blend.depthWrite = false
      const m2 = new THREE.SkinnedMesh(mesh.geometry, blend)
      m2.frustumCulled = false
      m2.bind(ctx.skeleton, new THREE.Matrix4())
      ctx.root.add(m2)
      if (soft === 'only') mesh.visible = false
      return m2
    }
    return mesh
  }
  const waist = ctx.data.base ? restWaist(ctx) : 0
  const t = sel.outfitTint
  const outfit = piece(sel.outfit, t ? { tint: new THREE.Color(t.color), tintK: t.k, splitY: t.upper ? waist : undefined } : {})
  // shoe shafts sit a few millimetres into slim trouser hems: the hem wins the depth test there
  if (outfit) {
    const m = outfit.material as THREE.Material
    m.polygonOffset = true
    m.polygonOffsetFactor = -4
    m.polygonOffsetUnits = -16
  }
  piece(sel.shoes)
  piece(sel.hat, sel.hatTint ? { tint: new THREE.Color(sel.hatTint), tintK: 0.85 } : {})
  const hc = new THREE.Color(hairC)
  // strands flow out from the crown: a little behind the top of the skull
  let topY = -1
  for (const v of ctx.data.meshes.body.vert) if (Math.abs(ctx.data.base[v * 3]) < 0.02) topY = Math.max(topY, ctx.data.base[v * 3 + 1])
  const hj = ctx.restJoint('head')
  const crown = new THREE.Vector3(0, topY + 0.01, hj.z - 0.02)
  const hair = piece(sel.hair, { tint: hc, tintK: 1, roughness: 0.78, detail: (sel.hair && WEAR[sel.hair]?.luma) || undefined, clip: sel.hairClip, crown }, 0, 'edge')
  const hp = sel.hair && set.proxies.get(sel.hair)
  if (hp) ctx.hairPts = fitProxy(hp, ctx.pos)
  if (hair) {
    hair.renderOrder = 3
    ctx.hairGeo = hair.geometry
  }
  const brows = piece(sel.brows, { tint: hc.clone().multiplyScalar(0.8), tintK: 1, lumaOnly: true, alpha: true, doubleSided: true }, 0, 'only')
  if (brows) brows.renderOrder = 2
  const lashes = piece(sel.lashes, { tint: new THREE.Color('#141016'), tintK: 1, lumaOnly: true, alpha: true, doubleSided: true, fadeBelow: ctx.restJoint('eye.L').y }, 0, 'only')
  if (lashes) lashes.renderOrder = 2
}

/** points on a hair mesh where its texture is solid (strands, not the clear card around them) */
function opaqueHair(px: Proxy, at: Float32Array, tex: THREE.Texture | undefined, rest?: Float32Array, clip?: { halfX?: number; minY?: number }) {
  let alpha: ((u: number, v: number) => number) | null = null
  try {
    const img = tex?.image as CanvasImageSource | undefined
    if (img && typeof document !== 'undefined') {
      const N = 256
      const cv = document.createElement('canvas')
      cv.width = cv.height = N
      const g = cv.getContext('2d', { willReadFrequently: true })
      if (g) {
        g.drawImage(img, 0, 0, N, N)
        const d = g.getImageData(0, 0, N, N).data
        alpha = (u, v) => d[(Math.min(N - 1, Math.max(0, Math.floor((tex!.flipY ? 1 - v : v) * N))) * N + Math.min(N - 1, Math.max(0, Math.floor(u * N)))) * 4 + 3] / 255
      }
    }
  } catch {
    alpha = null
  }
  const out: number[] = []
  const B = [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]
  for (let t = 0; t < px.index.length; t += 3) {
    const r = [px.index[t], px.index[t + 1], px.index[t + 2]]
    for (const [a, b, c] of B) {
      const u = px.uv[r[0] * 2] * a + px.uv[r[1] * 2] * b + px.uv[r[2] * 2] * c
      const v = px.uv[r[0] * 2 + 1] * a + px.uv[r[1] * 2 + 1] * b + px.uv[r[2] * 2 + 1] * c
      if (alpha && alpha(u, v) < 0.6) continue
      if (rest && clip) {
        // what a cut-down style keeps (as the hair material's clip)
        const at3 = (n: number) => rest[px.vmap[r[0]] * 3 + n] * a + rest[px.vmap[r[1]] * 3 + n] * b + rest[px.vmap[r[2]] * 3 + n] * c
        if (Math.abs(at3(0)) > (clip.halfX ?? 10) || at3(1) < (clip.minY ?? -10)) continue
      }
      for (let n = 0; n < 3; n++) out.push(at[px.vmap[r[0]] * 3 + n] * a + at[px.vmap[r[1]] * 3 + n] * b + at[px.vmap[r[2]] * 3 + n] * c)
    }
  }
  return new Float32Array(out)
}

/**
 * how much of each skin vertex a worn hair mesh covers: hair right above the skin along its normal
 * (not hair hanging beside it). The skin there takes the hair colour, so partings and gaps
 * between strand cards show hair roots instead of a bald scalp.
 */
function hairCover(ctx: Ctx, verts: ArrayLike<number>, hair: Float32Array) {
  const { pos, nrm } = ctx
  const C = 0.015
  const grid = new Map<string, number[]>()
  const key = (x: number, y: number, z: number) => `${Math.floor(x / C)},${Math.floor(y / C)},${Math.floor(z / C)}`
  for (let i = 0; i < hair.length; i += 3) {
    const k = key(hair[i], hair[i + 1], hair[i + 2])
    const g = grid.get(k)
    if (g) g.push(i)
    else grid.set(k, [i])
  }
  const neck = ctx.joint('head').y - 0.02
  const out = new Float32Array(verts.length)
  for (let r = 0; r < verts.length; r++) {
    const v = verts[r] * 3
    const px = pos[v], py = pos[v + 1], pz = pos[v + 2]
    if (py < neck) continue
    const nx = nrm[v], ny = nrm[v + 1], nz = nrm[v + 2]
    let best = 0
    const cx = Math.floor(px / C), cy = Math.floor(py / C), cz = Math.floor(pz / C)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const g = grid.get(`${cx + a},${cy + b},${cz + c}`)
      if (!g) continue
      for (const i of g) {
        const dx = hair[i] - px, dy = hair[i + 1] - py, dz = hair[i + 2] - pz
        const along = dx * nx + dy * ny + dz * nz
        if (along < 0.0005 || along > 0.02) continue
        const side = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along))
        best = Math.max(best, 1 - THREE.MathUtils.smoothstep(side, 0.003, 0.008))
      }
    }
    out[r] = best
  }
  return out
}

/** rest-space waist height (between the pelvis and the lowest spine joints) */
function restWaist(ctx: Ctx) {
  return (ctx.restJoint('spine05').y * 0.35 + ctx.restJoint('spine04').y * 0.65)
}
