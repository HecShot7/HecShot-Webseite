/**
 * Loader for human.bin (built by scripts/build-human.py from the CC0 MakeHuman base mesh).
 * Decodes positions, meshes, skeleton, skin weights and morph targets.
 */
import url from './human.bin?url'

type Chunk = { o: number; n: number; t: string }
interface Header {
  verts: number
  step: number
  pos: Chunk & { min: number[]; scale: number[] }
  meshes: Record<string, { vert: Chunk; uv: Chunk; index: Chunk }>
  bones: { name: string; parent: number; head: number[]; tail: number[] }[]
  skin: { index: Chunk; weight: Chunk }
  lip: Chunk
  targets: { name: string; dense?: Chunk; index?: Chunk; delta?: Chunk }[]
}

export interface MeshData {
  /** packed vertex index for each render vertex */
  vert: Uint16Array
  uv: Float32Array
  index: Uint16Array
}
export interface Target {
  /** packed vertex indices, or null when the target covers every vertex */
  idx: Uint16Array | null
  d: Float32Array
}
export interface HumanData {
  n: number
  base: Float32Array
  meshes: Record<'body' | 'tights' | 'hairhelper' | 'lashesUp' | 'lashesLow' | 'teeth', MeshData>
  bones: { name: string; parent: number; head: Uint16Array; tail: Uint16Array }[]
  skinIndex: Uint8Array
  skinWeight: Uint8Array
  /** 0..255 per packed vertex: lip region */
  lip: Uint8Array
  targets: Map<string, Target>
}

function view(buf: ArrayBuffer, base: number, c: Chunk) {
  const o = base + c.o
  switch (c.t) {
    case '<u2':
      return new Uint16Array(buf, o, c.n)
    case '<i2':
      return new Int16Array(buf, o, c.n)
    default:
      return new Uint8Array(buf, o, c.n)
  }
}

/** inverse of planes() in build-human.py: byte planes → delta-decoded int16 xyz → metres */
function unplane(bytes: Uint8Array, count: number, step: number) {
  const out = new Float32Array(count * 3)
  for (let c = 0; c < 3; c++) {
    const lo = c * 2 * count, hi = lo + count
    let acc = 0
    for (let i = 0; i < count; i++) {
      const u = bytes[lo + i] | (bytes[hi + i] << 8)
      acc = (acc + ((u << 16) >> 16)) | 0
      acc = (acc << 16) >> 16
      out[i * 3 + c] = acc * step
    }
  }
  return out
}

export async function inflate(res: Response): Promise<ArrayBuffer> {
  let raw = await res.arrayBuffer()
  let b = new Uint8Array(raw)
  // the test-link host serves no binary files: there the gzip ships as base64 text ("H4sI" = gzip magic)
  if (b[0] === 0x48 && b[1] === 0x34 && b[2] === 0x73 && b[3] === 0x49) {
    b = Uint8Array.from(atob(new TextDecoder().decode(b).trim()), (c) => c.charCodeAt(0))
    raw = b.buffer as ArrayBuffer
  }
  // some hosts already decode gzip on the wire; the packed file starts with a small header length
  if (b[0] !== 0x1f || b[1] !== 0x8b) return raw
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

/** the test-link host serves no .bin files: its build ships them as base64 .txt (see inflate) */
export const packedUrl = (u: string) => (import.meta.env.VITE_BUNDLED_MAP === '1' ? u.replace(/\.bin$/, '.txt') : u)

let cache: Promise<HumanData> | null = null
export function loadHuman(): Promise<HumanData> {
  cache ??= fetch(packedUrl(url))
    .then((r) => {
      if (!r.ok) throw new Error('human.bin ' + r.status)
      return inflate(r)
    })
    .then(parse)
  cache.catch(() => (cache = null))
  return cache
}

export function parse(buf: ArrayBuffer): HumanData {
  const hl = new DataView(buf).getUint32(0, true)
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as Header
  const base0 = 4 + hl
  const n = h.verts
  const q = view(buf, base0, h.pos) as Uint16Array
  const base = new Float32Array(n * 3)
  for (let i = 0; i < n * 3; i++) base[i] = h.pos.min[i % 3] + q[i] * h.pos.scale[i % 3]

  const meshes = {} as HumanData['meshes']
  for (const [k, m] of Object.entries(h.meshes)) {
    const uvq = view(buf, base0, m.uv) as Uint16Array
    const uv = new Float32Array(uvq.length)
    for (let i = 0; i < uv.length; i++) uv[i] = uvq[i] / 65535
    meshes[k as keyof HumanData['meshes']] = { vert: view(buf, base0, m.vert) as Uint16Array, uv, index: view(buf, base0, m.index) as Uint16Array }
  }

  const targets = new Map<string, Target>()
  for (const t of h.targets) {
    if (t.dense) {
      targets.set(t.name, { idx: null, d: unplane(view(buf, base0, t.dense) as Uint8Array, n, h.step) })
    } else {
      const gaps = view(buf, base0, t.index!) as Uint16Array
      const idx = new Uint16Array(gaps.length)
      let at = -1
      for (let i = 0; i < gaps.length; i++) idx[i] = at += gaps[i]
      targets.set(t.name, { idx, d: unplane(view(buf, base0, t.delta!) as Uint8Array, idx.length, h.step) })
    }
  }

  return {
    n,
    base,
    meshes,
    bones: h.bones.map((b) => ({ name: b.name, parent: b.parent, head: Uint16Array.from(b.head), tail: Uint16Array.from(b.tail) })),
    skinIndex: view(buf, base0, h.skin.index) as Uint8Array,
    skinWeight: view(buf, base0, h.skin.weight) as Uint8Array,
    lip: view(buf, base0, h.lip) as Uint8Array,
    targets,
  }
}

/** base + Σ w·target, in place into out */
export function morph(data: HumanData, weights: Record<string, number>, out = new Float32Array(data.n * 3)) {
  out.set(data.base)
  for (const [name, w] of Object.entries(weights)) {
    if (!w) continue
    const t = data.targets.get(name)
    if (!t) continue
    const d = t.d
    if (!t.idx) {
      for (let i = 0; i < d.length; i++) out[i] += w * d[i]
    } else {
      const idx = t.idx
      for (let i = 0; i < idx.length; i++) {
        const j = idx[i] * 3
        out[j] += w * d[i * 3]
        out[j + 1] += w * d[i * 3 + 1]
        out[j + 2] += w * d[i * 3 + 2]
      }
    }
  }
  return out
}
