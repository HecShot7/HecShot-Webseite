/**
 * Accessories fitted to the morphed body: hats grown from a measured head shape, glasses that
 * sit on the eyes and reach the ears, earrings on the real lobes and chains that rest on the
 * neck and chest. Everything hangs off bones, so it follows the pose and idle animation.
 */
import * as THREE from 'three'
import type { Ctx } from './build'
import { ITEM } from '../../game/wardrobe'
import { HAIR, hairlineFor, shellThick } from './hair'
import { hairline } from './hairline'

const it = (id: string) => ITEM[id] ?? { c: undefined, c2: undefined }
const metal = (c: string, rough = 0.28) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: rough, clearcoat: 0.3 })
const cloth = (c: string, rough = 0.85) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.3) })

interface Head {
  /** centre of the skull (placed space) */
  c: THREE.Vector3
  /** furthest head point (plus hair) from c along a direction */
  dist(d: THREE.Vector3): number
  top: number
  eyeY: number
  lobe: [THREE.Vector3, THREE.Vector3]
  earTop: [THREE.Vector3, THREE.Vector3]
  eye: [THREE.Vector3, THREE.Vector3]
  /** frontmost skin depth near (x, y): where something worn on the face must stay in front of */
  front(x: number, y: number, r?: number): number
}

/** spherical depth map of the head around the skull centre */
function measureHead(ctx: Ctx, padAt: (v: number) => number, earsCovered = false, extra?: Float32Array): Head {
  const { pos, data } = ctx
  const H = ctx.joint('head')
  const eyeL = ctx.joint('eye.L'), eyeR = ctx.joint('eye.R')
  const eyeY = (eyeL.y + eyeR.y) / 2
  const verts: number[] = []
  let top = -1
  for (const v of data.meshes.body.vert) {
    const y = pos[v * 3 + 1]
    if (y > H.y - 0.01 && Math.abs(pos[v * 3]) < 0.14) {
      verts.push(v)
      top = Math.max(top, y)
    }
  }
  const c = new THREE.Vector3(0, eyeY + 0.015, eyeL.z - 0.075)
  // ears: the widest head points
  let wide = 0
  for (const v of verts) if (pos[v * 3 + 1] > eyeY - 0.06) wide = Math.max(wide, Math.abs(pos[v * 3]))
  const ear = (s: number) => {
    let lo: THREE.Vector3 | null = null, hi: THREE.Vector3 | null = null
    for (const v of verts) {
      const x = pos[v * 3] * s
      if (x < wide - 0.012 || pos[v * 3 + 1] < eyeY - 0.08) continue
      const p = new THREE.Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])
      if (!lo || p.y < lo.y) lo = p
      if (!hi || p.y > hi.y) hi = p
    }
    return [lo ?? new THREE.Vector3(s * wide, eyeY - 0.04, c.z), hi ?? new THREE.Vector3(s * wide, eyeY + 0.01, c.z)]
  }
  const [loL, hiL] = ear(1), [loR, hiR] = ear(-1)
  const NT = 24, NP = 48
  const map = new Float32Array(NT * NP)
  const bin = (d: THREE.Vector3) => {
    const t = Math.min(NT - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, d.y))) / Math.PI) * NT))
    const p = ((Math.floor(((Math.atan2(d.x, d.z) + Math.PI) / (2 * Math.PI)) * NP) % NP) + NP) % NP
    return [t, p]
  }
  const d = new THREE.Vector3()
  for (const v of verts) {
    d.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).sub(c)
    const r = d.length()
    d.divideScalar(r)
    // ears do not hold hats up
    const isEar = !earsCovered && Math.abs(pos[v * 3]) > wide - 0.014 && pos[v * 3 + 1] < hiL.y + 0.004
    const pad = !isEar ? padAt(v) : 0
    const [t, p] = bin(d)
    map[t * NP + p] = Math.max(map[t * NP + p], isEar ? r * 0.85 : r + pad)
  }
  // real hair: a hat presses it flat, so it lifts the hat by a little more than half its height
  if (extra) {
    const h = new THREE.Vector3()
    for (let i = 0; i < extra.length; i += 3) {
      if (extra[i + 1] < eyeY - 0.01) continue
      h.set(extra[i], extra[i + 1], extra[i + 2]).sub(c)
      const r = h.length()
      h.divideScalar(r)
      const [t, p] = bin(h)
      const under = map[t * NP + p]
      map[t * NP + p] = Math.max(under, under ? under + (r - under) * 0.55 : r * 0.95)
    }
  }
  const at = (m: Float32Array, t: number, p: number) => m[Math.max(0, Math.min(NT - 1, t)) * NP + (((p % NP) + NP) % NP)]
  // fill holes and widen by one cell, then blur (never shrinking much) so hats come out smooth
  const g = map.slice()
  for (let t = 0; t < NT; t++)
    for (let p = 0; p < NP; p++) {
      let r = 0
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) r = Math.max(r, at(map, t + i, p + j))
      g[t * NP + p] = r
    }
  for (let t = 0; t < NT; t++) for (let p = 0; p < NP; p++) if (!g[t * NP + p]) g[t * NP + p] = at(g, t - 1, p) || 0.09
  for (let pass = 0; pass < 3; pass++) {
    const c2 = g.slice()
    for (let t = 0; t < NT; t++)
      for (let p = 0; p < NP; p++) {
        const blur = (at(c2, t - 1, p) + at(c2, t + 1, p) + at(c2, t, p - 1) + at(c2, t, p + 1) + 4 * at(c2, t, p)) / 8
        g[t * NP + p] = Math.max(at(c2, t, p) * 0.985, blur)
      }
  }
  const dist = (dir: THREE.Vector3) => {
    const ft = (Math.acos(Math.max(-1, Math.min(1, dir.y))) / Math.PI) * NT - 0.5
    const fp = ((Math.atan2(dir.x, dir.z) + Math.PI) / (2 * Math.PI)) * NP - 0.5
    const t0 = Math.floor(ft), p0 = Math.floor(fp), a = ft - t0, b = fp - p0
    return (at(g, t0, p0) * (1 - b) + at(g, t0, p0 + 1) * b) * (1 - a) + (at(g, t0 + 1, p0) * (1 - b) + at(g, t0 + 1, p0 + 1) * b) * a
  }
  const face: number[] = []
  for (const v of verts) if (Math.abs(pos[v * 3 + 1] - eyeY) < 0.06 && pos[v * 3 + 2] > eyeL.z - 0.04) face.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])
  const front = (x: number, y: number, r = 0.006) => {
    let z = -Infinity
    for (let i = 0; i < face.length; i += 3) {
      const dx = face[i] - x, dy = face[i + 1] - y
      if (dx * dx + dy * dy < r * r && face[i + 2] > z) z = face[i + 2]
    }
    return z === -Infinity ? eyeL.z : z
  }
  return { c, top, eyeY, lobe: [loL, loR], earTop: [hiL, hiR], eye: [eyeL, eyeR], dist, front }
}

const dirOf = (th: number, phi: number) => new THREE.Vector3(Math.sin(th) * Math.sin(phi), Math.cos(th), Math.sin(th) * Math.cos(phi))

/** polar angle at which the surface (plus extra) reaches height y in column phi */
function thAt(h: Head, phi: number, y: number, extra: number) {
  let lo = 0, hi = Math.PI * 0.85
  for (let k = 0; k < 24; k++) {
    const m = (lo + hi) / 2
    const d = dirOf(m, phi)
    if (h.c.y + d.y * (h.dist(d) + extra) > y) lo = m
    else hi = m
  }
  return (lo + hi) / 2
}

/** point on the head surface (plus extra) at height y in column phi */
function onHead(h: Head, phi: number, y: number, extra: number) {
  const d = dirOf(thAt(h, phi, y, extra), phi)
  return h.c.clone().addScaledVector(d, h.dist(d) + extra)
}

/** a shell over the head down to a cut that is lower at the back (tilt) */
function dome(h: Head, extra: number, cutFront: number, cutBack: number, opts: { segs?: number; slouch?: number } = {}) {
  const NU = 64, NV = opts.segs ?? 20
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const dir = new THREE.Vector3()
  for (let j = 0; j <= NV; j++) {
    for (let i = 0; i <= NU; i++) {
      const phi = (i / NU) * Math.PI * 2
      const back = (1 - Math.cos(phi)) / 2 // 0 front, 1 back
      const cut = cutFront + (cutBack - cutFront) * back
      // polar angle from the top down to where the shell meets the cut plane
      const limit = thAt(h, phi, cut, extra)
      const th = (j / NV) * limit
      dir.copy(dirOf(th, phi))
      let r = h.dist(dir) + extra
      if (opts.slouch) r += opts.slouch * Math.max(0, -Math.cos(phi)) * Math.sin(th * 0.9) * (1 - j / NV)
      pos.push(h.c.x + dir.x * r, h.c.y + dir.y * r, h.c.z + dir.z * r)
      uv.push(i / NU, j / NV)
    }
  }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i
      idx.push(a, a + NU + 1, a + 1, a + 1, a + NU + 1, a + NU + 2)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // the rim: the last row of points, for bands and brims
  const rim: THREE.Vector3[] = []
  for (let i = 0; i <= NU; i++) {
    const k = (NV * (NU + 1) + i) * 3
    rim.push(new THREE.Vector3(pos[k], pos[k + 1], pos[k + 2]))
  }
  return { g, rim }
}

/** a flat ring outwards from a closed rim; droop bends it down, front-only keeps the front part */
function brim(rim: THREE.Vector3[], c: THREE.Vector3, width: (phi: number) => number, droop: number) {
  const pos: number[] = [], idx: number[] = []
  const n = rim.length
  for (let i = 0; i < n; i++) {
    const p = rim[i]
    const out = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize()
    const w = width(Math.atan2(out.x, out.z))
    pos.push(p.x, p.y, p.z)
    pos.push(p.x + out.x * w, p.y - droop * w, p.z + out.z * w)
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function tube(points: THREE.Vector3[], r: number, closed = false, segs = 64, radial = 8) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'centripetal'), segs, r, radial, closed)
}

/** knitted / woven texture for hats and scarves */
function knitTexture(ribs: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#d8d8d8'
  g.fillRect(0, 0, 128, 128)
  for (let x = 0; x < 128; x += 128 / ribs) {
    const grd = g.createLinearGradient(x, 0, x + 128 / ribs, 0)
    grd.addColorStop(0, 'rgba(0,0,0,0.35)')
    grd.addColorStop(0.5, 'rgba(255,255,255,0.2)')
    grd.addColorStop(1, 'rgba(0,0,0,0.35)')
    g.fillStyle = grd
    g.fillRect(x, 0, 128 / ribs, 128)
  }
  for (let y = 0; y < 128; y += 4) {
    g.fillStyle = 'rgba(0,0,0,0.08)'
    g.fillRect(0, y, 128, 1)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** six-panel cap fabric: stitched seams and a faint twill */
function panelTexture() {
  const W = 256, cv = document.createElement('canvas')
  cv.width = W
  cv.height = 64
  const g = cv.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, 64)
  for (let y = 0; y < 64; y += 2) {
    g.fillStyle = `rgba(0,0,0,${y % 4 ? 0.025 : 0.012})`
    g.fillRect(0, y, W, 1)
  }
  for (let k = 0; k < 6; k++) {
    const x = ((k + 0.5) / 6) * W
    g.fillStyle = 'rgba(0,0,0,0.28)'
    g.fillRect(x - 1, 0, 2, 64)
    g.fillStyle = 'rgba(255,255,255,0.25)'
    for (let y = 1; y < 64; y += 3) {
      g.fillRect(x - 3, y, 1, 1.5)
      g.fillRect(x + 2, y, 1, 1.5)
    }
  }
  // eyelets near the top of each panel
  for (let k = 0; k < 6; k++) {
    g.fillStyle = 'rgba(0,0,0,0.45)'
    g.beginPath()
    g.arc((k / 6) * W, 9, 1.6, 0, Math.PI * 2)
    g.fill()
  }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** a cap's bill: oval in plan, attached to the front of the rim, curved down at its sides */
function visor(rim: THREE.Vector3[], c: THREE.Vector3, depth: number, spread: number, droop: number, curl: number) {
  const N = 40, M = 6
  const half = spread
  const at = (phi: number) => {
    // rim point at this column (rim runs 0..2π)
    const f = (((phi / (Math.PI * 2)) % 1) + 1) % 1 * (rim.length - 1)
    const i = Math.floor(f), t = f - i
    return rim[i].clone().lerp(rim[Math.min(rim.length - 1, i + 1)], t)
  }
  const top: number[] = [], bot: number[] = [], idx: number[] = [], edge: THREE.Vector3[] = []
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1
    const phi = u * half
    const p = at(phi)
    const out = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize()
    // bend the outward direction toward straight ahead so the bill is a flat oval, not a ring
    out.lerp(new THREE.Vector3(0, 0, 1), 0.55).normalize()
    const len = depth * Math.sqrt(Math.max(0, 1 - u * u * 0.94)) + 0.004
    for (let j = 0; j <= M; j++) {
      const s = j / M
      const q = p.clone().addScaledVector(out, len * s)
      q.y -= droop * len * s + curl * u * u * len * s * 0.55 + 0.0015 * s
      top.push(q.x, q.y, q.z)
      bot.push(q.x, q.y - 0.0028, q.z)
      if (j === M) edge.push(q.clone().add(new THREE.Vector3(0, -0.0014, 0)))
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j
      idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1)
    }
  const mk = (pts: number[], flip: boolean) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    const ix = flip ? idx.slice() : idx
    if (flip) for (let k = 0; k < ix.length; k += 3) [ix[k + 1], ix[k + 2]] = [ix[k + 2], ix[k + 1]]
    g.setIndex(ix)
    g.computeVertexNormals()
    return g
  }
  return { top: mk(top, false), bottom: mk(bot, true), edge }
}

export function addAccessories(ctx: Ctx) {
  const { avatar } = ctx
  const head = ctx.boneByName.get('head')!
  head.updateMatrixWorld(true)
  const neckBone = ctx.boneByName.get('neck01') ?? head
  const spine = ctx.boneByName.get('spine01') ?? ctx.boneByName.get('spine02') ?? head
  const add = (parent: THREE.Bone, geo: THREE.BufferGeometry, mat: THREE.Material, at?: THREE.Vector3) => {
    ctx.track(geo)
    ctx.track(mat)
    const m = new THREE.Mesh(geo, mat)
    parent.updateMatrixWorld(true)
    m.position.copy(parent.worldToLocal(new THREE.Vector3()))
    if (at) m.position.add(at)
    parent.add(m)
    return m
  }
  const hatOn = avatar.head && avatar.head !== 'head-none'
  const hs = HAIR[avatar.hair] ?? HAIR['hair-side']
  const curtain = !!hs.extras?.includes('curtain')
  const hl = hairlineFor(ctx, avatar.hair)
  const B = ctx.data.base
  // hair lifts hats only where it grows; a curtain adds its own thickness behind the face
  const padAt = (v: number) => {
    if ((hs.kind ?? 0) === 3) return 0.002
    const inHair = hairline(hl, B[v * 3], B[v * 3 + 1], B[v * 3 + 2])
    const shell = Math.min(1, Math.max(0, (inHair + 0.004) / 0.012)) * shellThick(hs, !!hatOn)
    const behind = curtain ? Math.min(1, Math.max(0, (0.09 - B[v * 3 + 2]) / 0.04)) * 0.02 : 0
    return 0.003 + Math.min(0.03, shell + behind)
  }
  const h = ctx.sel ? measureHead(ctx, () => 0.003, !!ctx.hairPts && ctx.sel.hair !== undefined && /long|bob|braid|ponytail|culturalibre_hair_01/.test(ctx.sel.hair), ctx.hairPts) : measureHead(ctx, padAt, curtain)

  // hats over real hair sit on the skull and press the hair under them flat
  const hc = ctx.sel && ctx.hairGeo ? measureHead(ctx, () => 0.003) : h
  const press = (cutFront: number, cutBack: number, over = 0.0015) => {
    const g = ctx.hairGeo
    if (!g || hc === h) return
    const p = g.attributes.position as THREE.BufferAttribute
    const d = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      d.set(p.getX(i), p.getY(i), p.getZ(i)).sub(hc.c)
      const back = (1 - d.z / Math.max(1e-6, Math.hypot(d.x, d.z))) / 2
      const cut = cutFront + (cutBack - cutFront) * back
      const w = Math.min(1, Math.max(0, (p.getY(i) - (cut - 0.022)) / 0.02))
      if (!w) continue
      const r = d.length()
      d.divideScalar(r)
      const lim = hc.dist(d) + over
      if (r <= lim) continue
      const r2 = r + (lim + (r - lim) * 0.03 - r) * w * w * (3 - 2 * w)
      p.setXYZ(i, hc.c.x + d.x * r2, hc.c.y + d.y * r2, hc.c.z + d.z * r2)
    }
    p.needsUpdate = true
    g.computeVertexNormals()
  }

  // ---------------------------------------------------------------- head
  if (hatOn) {
    const item = it(avatar.head)
    const c1 = item.c ?? '#A18AFF', c2 = item.c2 ?? c1
    const browY = h.eyeY + 0.03
    switch (avatar.head) {
      case 'head-cap':
      case 'head-snap': {
        const snap = avatar.head === 'head-snap'
        const cutF = browY + 0.014, cutB = h.eyeY - 0.004
        press(cutF, cutB)
        const { g, rim } = dome(hc, 0.008, cutF, cutB)
        const crown = add(head, g, Object.assign(cloth(c1, 0.75), { map: panelTexture() }))
        crown.name = 'hat'
        // the bill: only in front, an oval in plan, curved down at its sides unless it is a snapback
        const bill = visor(rim, hc.c, 0.08, 0.92, snap ? 0.03 : 0.16, snap ? 0.04 : 0.8)
        const bm = Object.assign(cloth(c2, 0.7), { side: THREE.DoubleSide })
        add(head, bill.top, bm)
        add(head, bill.bottom, cloth(snap ? '#2a2733' : c2, 0.8))
        add(head, tube(bill.edge, 0.0022, false, 96, 6), cloth(c2, 0.7))
        add(head, new THREE.SphereGeometry(0.0055, 12, 8), cloth(c2), new THREE.Vector3(hc.c.x, hc.c.y + hc.dist(new THREE.Vector3(0, 1, 0)) + 0.0085, hc.c.z))
        break
      }
      case 'head-beanie': {
        press(h.eyeY + 0.068, h.eyeY - 0.002)
        const { g } = dome(hc, 0.006, h.eyeY + 0.068, h.eyeY - 0.002, { slouch: 0.025 })
        const knit = knitTexture(24)
        knit.repeat.set(3, 2)
        add(head, g, Object.assign(cloth(c1, 0.95), { map: knit }))
        // folded cuff
        const cuff: THREE.Vector3[] = []
        for (let i = 0; i < 64; i++) {
          const phi = (i / 64) * Math.PI * 2
          const back = (1 - Math.cos(phi)) / 2
          cuff.push(onHead(hc, phi, h.eyeY + 0.068 - back * 0.07, 0.008))
        }
        const k2 = knitTexture(40)
        k2.repeat.set(4, 1)
        add(head, tube(cuff, 0.0095, true, 128, 10), Object.assign(cloth(c1, 0.95), { map: k2 }))
        break
      }
      case 'head-bandana': {
        press(browY + 0.006, h.eyeY - 0.015)
        const { g, rim } = dome(hc, 0.003, browY + 0.006, h.eyeY - 0.015)
        add(head, g, cloth(c1, 0.8))
        const back = rim[Math.floor(rim.length / 2)]
        for (const s of [-1, 1]) {
          const pts = [back.clone(), back.clone().add(new THREE.Vector3(s * 0.02, -0.03, -0.02)), back.clone().add(new THREE.Vector3(s * 0.03, -0.07, -0.025))]
          add(head, tube(pts, 0.009, false, 12, 6), cloth(c1, 0.8))
        }
        add(head, new THREE.SphereGeometry(0.014, 12, 10), cloth(c1, 0.8), back.clone().add(new THREE.Vector3(0, 0, -0.008)))
        break
      }
      case 'head-bucket': {
        press(browY + 0.02, h.eyeY + 0.0)
        const { g, rim } = dome(hc, 0.012, browY + 0.02, h.eyeY + 0.0)
        add(head, g, cloth(c1, 0.9))
        add(head, brim(rim, hc.c, () => 0.055, 0.6), Object.assign(cloth(c1, 0.9), { side: THREE.DoubleSide }))
        break
      }
      case 'head-fedora': {
        const cutF = browY + 0.022, cutB = h.eyeY + 0.01
        press(cutF, cutB)
        // a felt crown: straight, slightly tapered sides from the band line up to a pinched top with a crease
        const N = 72, K = 14
        const ring: THREE.Vector3[] = []
        for (let i = 0; i <= N; i++) {
          const phi = (i / N) * Math.PI * 2
          ring.push(onHead(hc, phi, cutF + (cutB - cutF) * (1 - Math.cos(phi)) / 2, 0.012))
        }
        const topY = hc.c.y + hc.dist(new THREE.Vector3(0, 1, 0)) + 0.045
        const crownAt = (i: number, t: number) => {
          const r = ring[i]
          const k = 1 - 0.13 * t - 0.12 * Math.max(0, t - 0.8) / 0.2
          const x = hc.c.x + (r.x - hc.c.x) * k, z = hc.c.z + (r.z - hc.c.z) * k
          // the crease runs front to back; the front is pinched in on both sides
          const crease = Math.exp(-(((x - hc.c.x) / 0.03) ** 2)) * 0.018 * Math.max(0, (t - 0.75) / 0.25)
          const pinch = Math.max(0, Math.cos(Math.atan2(r.x - hc.c.x, r.z - hc.c.z))) ** 4 * 0.004 * t
          const y = r.y + (topY - r.y - crease) * t
          return new THREE.Vector3(x - Math.sign(x - hc.c.x) * pinch, y, z)
        }
        const part = (t0: number, t1: number) => {
          const P: number[] = [], I: number[] = []
          for (let j = 0; j <= K; j++)
            for (let i = 0; i <= N; i++) {
              const q = crownAt(i, t0 + ((t1 - t0) * j) / K)
              P.push(q.x, q.y, q.z)
            }
          for (let j = 0; j < K; j++)
            for (let i = 0; i < N; i++) {
              const o = j * (N + 1) + i
              I.push(o, o + 1, o + N + 1, o + 1, o + N + 2, o + N + 1)
            }
          const g = new THREE.BufferGeometry()
          g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
          g.setIndex(I)
          g.computeVertexNormals()
          return g
        }
        const felt = cloth(c1, 0.75)
        const crown = add(head, part(0.19, 1), felt)
        crown.name = 'hat'
        // the top: a fan over the last row
        const tp: number[] = [], ti: number[] = []
        const mid = crownAt(0, 1).clone().setX(hc.c.x).setZ(hc.c.z)
        mid.y = topY - 0.02
        tp.push(mid.x, mid.y, mid.z)
        for (let i = 0; i <= N; i++) {
          const q = crownAt(i, 1)
          tp.push(q.x, q.y, q.z)
          if (i < N) ti.push(0, i + 2, i + 1)
        }
        const tg = new THREE.BufferGeometry()
        tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3))
        tg.setIndex(ti)
        tg.computeVertexNormals()
        add(head, tg, felt)
        add(head, part(0, 0.19), cloth(c2, 0.5))
        add(head, brim(ring, hc.c, (phi) => 0.068 + Math.cos(phi) * 0.008, 0.1), Object.assign(cloth(c1, 0.75), { side: THREE.DoubleSide }))
        break
      }
      case 'head-crown': {
        const N = 96
        const pts: number[] = [], idx: number[] = []
        const baseY = h.eyeY + 0.068
        for (let i = 0; i <= N; i++) {
          const phi = (i / N) * Math.PI * 2
          const p = onHead(h, phi, baseY, 0.004)
          const out = new THREE.Vector3(p.x - h.c.x, 0, p.z - h.c.z).normalize()
          const spike = Math.pow(Math.abs(Math.cos(phi * 4)), 8) * 0.03 + 0.02
          pts.push(p.x, p.y, p.z, p.x + out.x * 0.006, p.y + spike, p.z + out.z * 0.006)
        }
        for (let i = 0; i < N; i++) {
          const a = i * 2
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
        g.setIndex(idx)
        g.computeVertexNormals()
        add(head, g, Object.assign(metal('#F2CE83', 0.2), { side: THREE.DoubleSide }))
        for (let k = 0; k < 8; k++) {
          const phi = (k / 8) * Math.PI * 2
          const p = onHead(h, phi, baseY + 0.011, 0.008)
          add(head, new THREE.OctahedronGeometry(0.0055), new THREE.MeshPhysicalMaterial({ color: k % 2 ? '#F498C3' : '#5FD3E8', roughness: 0.05, clearcoat: 1, emissive: k % 2 ? '#5a1838' : '#10404a' }), p)
        }
        break
      }
      case 'head-visor': {
        const ring: THREE.Vector3[] = []
        for (let i = 0; i < 64; i++) {
          const phi = (i / 64) * Math.PI * 2
          ring.push(onHead(h, phi, h.eyeY + 0.05 - ((1 - Math.cos(phi)) / 2) * 0.02, 0.005))
        }
        add(head, tube(ring, 0.006, true, 96, 6), metal('#2a2540', 0.4))
        ring.push(ring[0].clone())
        const front = brim(ring, h.c, (phi) => Math.max(0, Math.cos(phi) - 0.2) * 0.08, -0.05)
        add(head, front, new THREE.MeshPhysicalMaterial({ color: '#F498C3', emissive: '#F498C3', emissiveIntensity: 0.5, transparent: true, opacity: 0.55, roughness: 0.1, side: THREE.DoubleSide }))
        break
      }
      case 'head-phones': {
        const arc: THREE.Vector3[] = []
        for (let i = 0; i <= 24; i++) {
          const a = -Math.PI / 2 + (i / 24) * Math.PI
          const d = new THREE.Vector3(Math.sin(a), Math.cos(a), -0.08).normalize()
          const r = h.dist(d) + 0.012
          arc.push(new THREE.Vector3(h.c.x + d.x * r, h.c.y + d.y * r, h.c.z + d.z * r))
        }
        add(head, tube(arc, 0.007, false, 40, 8), metal(c1Of(avatar.head), 0.35))
        for (const s of [0, 1]) {
          const e = h.earTop[s].clone().lerp(h.lobe[s], 0.5)
          const cup = new THREE.CylinderGeometry(0.03, 0.033, 0.024, 28)
          cup.rotateZ(Math.PI / 2)
          add(head, cup, cloth('#1B1922', 0.6), e.add(new THREE.Vector3((s ? -1 : 1) * 0.016, 0, 0.004)))
        }
        break
      }
    }
  }

  // ---------------------------------------------------------------- glasses
  if (avatar.face && avatar.face !== 'face-none') {
    const id = avatar.face
    const frameC = id === 'face-shades' ? '#13121A' : it(id).c ?? '#F2CE83'
    const tint: Record<string, [string, number]> = {
      'face-shades': ['#13121A', 0.88],
      'face-round': ['#BFD9FF', 0.14],
      'face-heart': ['#F498C3', 0.6],
      'face-aviator': ['#6B4128', 0.62],
      'face-led': ['#5FD3E8', 0.8],
    }
    const [lc, lo] = tint[id] ?? ['#13121A', 0.85]
    const frameMat = id === 'face-shades' || id === 'face-led' ? new THREE.MeshPhysicalMaterial({ color: frameC, roughness: 0.25, clearcoat: 0.8 }) : metal(frameC, 0.25)
    const lensMat = new THREE.MeshPhysicalMaterial({ color: lc, transparent: true, opacity: lo, roughness: 0.05, metalness: 0.2, clearcoat: 1, side: THREE.DoubleSide, emissive: id === 'face-led' ? lc : '#000', emissiveIntensity: id === 'face-led' ? 0.6 : 0 })
    const [eL, eR] = h.eye
    const ipd = Math.abs(eL.x - eR.x)
    const y = (eL.y + eR.y) / 2 - 0.001
    const W = ipd * 0.42, Hh = ipd * 0.29
    const lens = () => {
      const s = new THREE.Shape()
      if (id === 'face-round') s.absarc(0, 0, W * 0.82, 0, Math.PI * 2, false)
      else if (id === 'face-heart') {
        s.moveTo(0, -Hh * 1.05)
        s.bezierCurveTo(W * 1.1, -Hh * 0.2, W * 0.9, Hh * 1.2, 0, Hh * 0.45)
        s.bezierCurveTo(-W * 0.9, Hh * 1.2, -W * 1.1, -Hh * 0.2, 0, -Hh * 1.05)
      } else if (id === 'face-aviator') {
        // teardrop, deepest towards the nose
        for (let k = 0; k <= 40; k++) {
          const t = (k / 40) * Math.PI * 2
          const up = Math.sin(t) > 0
          const x = Math.cos(t) * W
          const yy = up ? Math.sin(t) * Hh * 0.75 : Math.sin(t) * Hh * (1.25 - 0.35 * Math.cos(t))
          if (k === 0) s.moveTo(x, yy)
          else s.lineTo(x, yy)
        }
      } else {
        const r = id === 'face-led' ? 0.004 : Hh * 0.4
        s.moveTo(-W + r, Hh)
        s.lineTo(W - r, Hh)
        s.quadraticCurveTo(W, Hh, W, Hh - r)
        s.lineTo(W, -Hh * 0.8 + r)
        s.quadraticCurveTo(W, -Hh * 0.8, W - r, -Hh * 0.8)
        s.lineTo(-W + r, -Hh * 0.8)
        s.quadraticCurveTo(-W, -Hh * 0.8, -W, -Hh * 0.8 + r)
        s.lineTo(-W, Hh - r)
        s.quadraticCurveTo(-W, Hh, -W + r, Hh)
      }
      return s
    }
    // one lens plane per eye, just clear of brow, cheek and nose; the outer half wraps back
    // towards the temple but never into the skin
    const rim = id === 'face-shades' ? 0.0026 : 0.0013
    const ends: THREE.Vector3[] = []
    for (const [e, sx] of [[eL, 1], [eR, -1]] as const) {
      const shape = lens()
      const cx = e.x + sx * 0.002
      const flip = id === 'face-aviator' ? sx : 1
      const outline = shape.getSpacedPoints(64).slice(0, -1)
      let plane = e.z + 0.022
      for (const p of outline) if (Math.abs(p.x) < W * 0.85) plane = Math.max(plane, h.front(cx + p.x * flip, y + p.y, 0.004) + rim + 0.004)
      const zAt = (lx: number, ly: number) => {
        const out = Math.max(0, lx * sx) / W
        return Math.max(plane - out * out * ipd * 0.16, h.front(cx + lx, y + ly, 0.005) + rim + 0.003)
      }
      const pts = outline.map((p) => new THREE.Vector3(cx + p.x * flip, y + p.y, zAt(p.x * flip, p.y)))
      add(head, tube(pts, rim, true, 80, 6), frameMat)
      const lg = new THREE.ShapeGeometry(shape, 24)
      const lp = lg.attributes.position
      for (let i = 0; i < lp.count; i++) {
        const lx = lp.getX(i) * flip
        lp.setXYZ(i, cx + lx, y + lp.getY(i), zAt(lx, lp.getY(i)) - 0.0004)
      }
      lg.computeVertexNormals()
      add(head, lg, lensMat)
      // temple arm to the ear
      const ox = W * 0.98
      const outer = new THREE.Vector3(cx + sx * ox, y + Hh * 0.55, zAt(sx * ox, Hh * 0.55))
      const ear = h.earTop[sx > 0 ? 0 : 1].clone()
      const mid = outer.clone().lerp(ear, 0.5)
      mid.x = sx * Math.max(Math.abs(mid.x), Math.abs(ear.x) + 0.004)
      const pts2 = [outer, mid.add(new THREE.Vector3(0, 0.003, 0)), ear.clone().add(new THREE.Vector3(-sx * 0.002, 0.003, -0.005)), ear.clone().add(new THREE.Vector3(-sx * 0.006, -0.02, -0.02))]
      add(head, tube(pts2, rim * 0.85, false, 24, 5), frameMat)
      ends.push(new THREE.Vector3(cx - sx * W * 0.97, y + Hh * 0.25, zAt(-sx * W * 0.97, Hh * 0.25)))
    }
    // bridge over the nose
    const by = y + Hh * 0.3
    const bridge = [ends[0], new THREE.Vector3(0, by + 0.002, Math.max(ends[0].z, h.front(0, by, 0.006) + rim + 0.003)), ends[1]]
    add(head, tube(bridge, rim, false, 16, 5), frameMat)
  }

  // ---------------------------------------------------------------- earrings
  if (avatar.ear && avatar.ear !== 'ear-none') {
    const id = avatar.ear
    const c = it(id).c ?? '#E9E6EF'
    const mat = metal(c, 0.2)
    for (const s of [0, 1]) {
      const sx = s ? -1 : 1
      const lobe = h.lobe[s].clone().add(new THREE.Vector3(sx * 0.001, 0.005, 0.002))
      switch (id) {
        case 'ear-stud':
          add(head, new THREE.SphereGeometry(0.0028, 12, 8), mat, lobe)
          break
        case 'ear-pearl':
          add(head, new THREE.SphereGeometry(0.0042, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#F3EFEF', roughness: 0.15, sheen: 1, sheenColor: '#F498C3', iridescence: 0.6 }), lobe.add(new THREE.Vector3(0, -0.004, 0)))
          break
        case 'ear-diamond':
          add(head, new THREE.OctahedronGeometry(0.0045), new THREE.MeshPhysicalMaterial({ color: '#E8FBFF', roughness: 0, metalness: 0.1, clearcoat: 1, iridescence: 1, emissive: '#1d3a40' }), lobe)
          break
        case 'ear-hoops':
        case 'ear-gold': {
          const r = id === 'ear-gold' ? 0.02 : 0.011
          const ring = new THREE.TorusGeometry(r, id === 'ear-gold' ? 0.0022 : 0.0012, 10, 40)
          ring.rotateY(Math.PI / 2 - sx * 0.3)
          add(head, ring, mat, lobe.clone().add(new THREE.Vector3(0, -r + 0.001, 0)))
          break
        }
        case 'ear-cross': {
          const g1 = new THREE.BoxGeometry(0.0016, 0.012, 0.0016)
          const g2 = new THREE.BoxGeometry(0.0016, 0.0016, 0.007)
          add(head, g1, mat, lobe.clone().add(new THREE.Vector3(0, -0.008, 0)))
          add(head, g2, mat, lobe.clone().add(new THREE.Vector3(0, -0.005, 0)))
          break
        }
        case 'ear-multi':
          for (let k = 0; k < 3; k++) {
            const p = h.lobe[s].clone().lerp(h.earTop[s], 0.2 + k * 0.25).add(new THREE.Vector3(sx * 0.002, 0, -0.004 - k * 0.002))
            const ring = new THREE.TorusGeometry(0.004, 0.0009, 8, 20)
            ring.rotateY(Math.PI / 2)
            add(head, ring, mat, p)
          }
          break
        case 'ear-feather': {
          const sh = new THREE.Shape()
          sh.moveTo(0, 0)
          sh.quadraticCurveTo(0.008, -0.02, 0, -0.045)
          sh.quadraticCurveTo(-0.008, -0.02, 0, 0)
          const g = new THREE.ShapeGeometry(sh, 10)
          g.rotateY(Math.PI / 2)
          add(head, g, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.6, sheen: 1, side: THREE.DoubleSide }), lobe.clone().add(new THREE.Vector3(sx * 0.002, -0.004, 0)))
          add(head, new THREE.SphereGeometry(0.002, 8, 6), metal('#F2CE83'), lobe)
          break
        }
      }
    }
  }

  // ---------------------------------------------------------------- neck
  if (avatar.neck && avatar.neck !== 'neck-none') {
    const id = avatar.neck
    const c = it(id).c ?? '#F2CE83'
    const n0 = ctx.joint('neck01')
    // surface ring around the neck / chest: measured from the body (clothes sit ~1 cm above)
    const ringAt = (yBack: number, yFront: number, pad: number, frontDrop = 0) => {
      const pts: THREE.Vector3[] = []
      const cz = n0.z
      const N = 48
      for (let i = 0; i < N; i++) {
        const phi = (i / N) * Math.PI * 2
        const f = (1 + Math.cos(phi)) / 2
        const y = yBack + (yFront - yBack) * f - frontDrop * Math.pow(f, 4)
        let r = 0
        for (const v of ctx.data.meshes.body.vert) {
          const py = ctx.pos[v * 3 + 1]
          if (Math.abs(py - y) > 0.012) continue
          const x = ctx.pos[v * 3], z = ctx.pos[v * 3 + 2] - cz
          if (Math.abs(x) > 0.12) continue
          const a = Math.atan2(x, z)
          let da = Math.abs(a - phi)
          if (da > Math.PI) da = 2 * Math.PI - da
          if (da < 0.12) r = Math.max(r, Math.hypot(x, z))
        }
        pts.push(new THREE.Vector3(Math.sin(phi) * (r + pad), y, cz + Math.cos(phi) * (r + pad)))
      }
      // circular smoothing of the radius so the chain hangs in a clean curve
      for (let pass = 0; pass < 3; pass++) {
        const rs = pts.map((p) => Math.hypot(p.x, p.z - cz))
        pts.forEach((p, i) => {
          const r = Math.max(rs[i] * 0.99, (rs[(i + N - 1) % N] + 2 * rs[i] + rs[(i + 1) % N]) / 4)
          const phi = (i / N) * Math.PI * 2
          p.set(Math.sin(phi) * r, p.y, cz + Math.cos(phi) * r)
        })
      }
      return pts
    }
    const clothed = (avatar.top ?? 'top-none') !== 'top-none'
    const pad = clothed ? 0.012 : 0.003
    switch (id) {
      case 'neck-chain':
      case 'neck-palm':
      case 'neck-tags':
      case 'neck-gold': {
        const thick = id === 'neck-gold' ? 0.0035 : 0.0012
        const drop = id === 'neck-gold' ? 0.05 : id === 'neck-chain' ? 0.07 : 0.09
        const ring = ringAt(n0.y + 0.01, n0.y - 0.03, pad + thick, drop)
        const mat = metal(id === 'neck-tags' ? '#C9D3E6' : c, id === 'neck-gold' ? 0.18 : 0.25)
        add(neckBone, tube(ring, thick, true, 160, id === 'neck-gold' ? 10 : 5), mat)
        if (id === 'neck-gold') {
          // second, longer strand
          add(spine, tube(ringAt(n0.y + 0.0, n0.y - 0.05, pad + thick, 0.08), thick * 0.8, true, 160, 8), mat)
        }
        const low = ring.reduce((a, b) => (b.y < a.y ? b : a))
        if (id === 'neck-palm') {
          const sh = new THREE.Shape()
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k - 2) * 0.55
            sh.moveTo(0, 0)
            sh.quadraticCurveTo(Math.cos(a + 0.3) * 0.012, 0.012 + Math.sin(a + 0.3) * 0.006, Math.cos(a) * 0.018, 0.01 + Math.sin(a) * -0.012)
            sh.quadraticCurveTo(Math.cos(a - 0.3) * 0.01, 0.006, 0, 0)
          }
          sh.moveTo(-0.0015, 0)
          sh.lineTo(0.0015, 0)
          sh.lineTo(0.0025, -0.022)
          sh.lineTo(-0.0025, -0.022)
          const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0015, bevelEnabled: false })
          add(neckBone, g, mat, low.clone().add(new THREE.Vector3(0, -0.003, 0.002)))
        }
        if (id === 'neck-tags') {
          for (const k of [0, 1]) {
            const g = new THREE.BoxGeometry(0.014, 0.024, 0.0012)
            const m = add(neckBone, g, mat, low.clone().add(new THREE.Vector3(k * 0.004, -0.014 - k * 0.004, 0.002 + k * 0.001)))
            m.rotation.z = k ? 0.2 : -0.1
          }
        }
        break
      }
      case 'neck-choker': {
        const ring = ringAt(n0.y + 0.035, n0.y + 0.03, 0.002)
        add(neckBone, tube(ring, 0.004, true, 96, 6), new THREE.MeshPhysicalMaterial({ color: '#13121A', roughness: 0.35, clearcoat: 0.6 }))
        const front = ring.reduce((a, b) => (b.z > a.z ? b : a))
        add(neckBone, new THREE.TorusGeometry(0.004, 0.0012, 8, 20), metal('#E9E6EF'), front.clone().add(new THREE.Vector3(0, -0.006, 0.003)))
        break
      }
      case 'neck-scarf': {
        const knit = knitTexture(16)
        knit.repeat.set(6, 1)
        const mat = Object.assign(cloth(c, 0.95), { map: knit })
        const ring = ringAt(n0.y + 0.02, n0.y - 0.005, pad + 0.008)
        add(neckBone, tube(ring, 0.015, true, 96, 12), mat)
        const front = ring.reduce((a, b) => (b.z > a.z ? b : a))
        const end = [front.clone().add(new THREE.Vector3(0.02, -0.01, 0.01)), front.clone().add(new THREE.Vector3(0.03, -0.07, 0.006)), front.clone().add(new THREE.Vector3(0.034, -0.16, -0.002))]
        const g = tube(end, 0.022, false, 16, 12)
        const mid = end[1]
        g.translate(-mid.x, -mid.y, -mid.z).scale(1, 1, 0.28).translate(mid.x, mid.y, mid.z)
        add(spine, g, mat)
        break
      }
    }
  }
}

function c1Of(id: string) {
  return it(id).c ?? '#F498C3'
}
