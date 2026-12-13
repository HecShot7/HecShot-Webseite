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

export function buildHuman(data: HumanData, avatar: AvatarConfig, look: Look): HumanRig {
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

  const ctx: Ctx = {
    data, pos, nrm, bones, boneByName, skeleton, root, track, skinned, avatar, look, sex: shape.sex,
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
  if (avatar.tattoo && avatar.tattoo !== 'tat-none') {
    const tex = track(new THREE.CanvasTexture(paintArm(null, avatar.tattoo, it(avatar.tattoo).c)))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.RepeatWrapping
    so.tattoo = tex
  }
  const skinMat = track(skinMaterial(so, ctx.cut, hairlineUniforms(hairlineFor(ctx, avatar.hair))))
  // lip mask as a vertex attribute
  const bodyMesh = skinned(body, skinMat)
  const lip = new Float32Array(body.vert.length)
  for (let i = 0; i < lip.length; i++) lip[i] = data.lip[body.vert[i]] / 255
  bodyMesh.geometry.setAttribute('lip', new THREE.BufferAttribute(lip, 1))
  bodyMesh.name = 'body'

  // ---------------------------------------------------------------- eyes, lashes, teeth
  const eyeItem = it(avatar.eyeColor)
  const iris = avatar.eyes === 'eyes-neon' ? '#F498C3' : eyeItem.c ?? '#6B4128'
  for (const s of ['L', 'R'] as const) {
    const c = eyeC[s]
    const r = 0.0122 * shape.scale * (1 + Math.max(-0.3, Math.min(0.3, (look.eyeSize ?? 0) * 0.08)))
    const mat = track(eyeMaterial(s === 'L' ? iris : eyeItem.c2 ?? iris, avatar.eyes === 'eyes-neon' || avatar.eyes === 'eyes-star'))
    const geo = track(new THREE.SphereGeometry(r, 40, 28))
    // planar front projection so the iris sits on +z
    const p = geo.attributes.position
    const uv = geo.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / r * 0.5 + 0.5, p.getY(i) / r * 0.5 + 0.5 + (p.getZ(i) < 0 ? 5 : 0))
    const eye = new THREE.Mesh(geo, mat)
    const bone = boneByName.get(`eye.${s}`)!
    bone.updateMatrixWorld(true)
    eye.position.copy(bone.worldToLocal(c.clone().add(new THREE.Vector3(0, 0, -0.0012))))
    // a slight outward gaze like real eyes
    eye.rotation.y = (s === 'L' ? 1 : -1) * 0.06
    bone.add(eye)
  }
  skinned(data.meshes.lashesUp, track(lashMaterial(so.eyeL, so.eyeR, 1))).renderOrder = 2
  skinned(data.meshes.lashesLow, track(lashMaterial(so.eyeL, so.eyeR, 0.45))).renderOrder = 2

  // ---------------------------------------------------------------- outfit, hair, accessories
  addClothes(ctx)
  addHair(ctx)
  addAccessories(ctx)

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
