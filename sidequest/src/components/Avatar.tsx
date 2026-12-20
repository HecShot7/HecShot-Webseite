import { createContext, useId, type ReactNode } from 'react'
import type { Profile } from '../lib/types'
import { ITEM, normalizeAvatar, type AvatarConfig, type Item } from '../game/wardrobe'
import { INK, mix } from './avatar/color'
import { RIM, Scene } from './avatar/scene'
import { Thumb3D } from './Thumb3D'

export { mix }

/*
 * The character portrait – one 100×100 SVG in a neon-noir poster style:
 * every piece is drawn flat with an ink outline, then the whole figure is lit at once –
 * a hard key light from the left, a violet shadow over the right side and a neon rim light
 * on the shadow edge that takes its colour from the scene.
 *
 * The head and everything on it is drawn in "head space" (skull 34.5…65.5, top at 21.5,
 * eye line 45.6) and scaled into the portrait, so hats, glasses and hair share one frame.
 *
 * Layers: scene → hair (back) → neck, tattoo → top → neck item → ears → head → face → beard
 *         → hair (front) → earrings → head item → glasses → lighting
 */

const it = (id: string): Item => ITEM[id] ?? { id, slot: 'skin', name: '', price: 0, rarity: 'basic' }
const SHADOW_TINT = '#2A1D4E'
const shadeOf = (c: string) => mix(c, SHADOW_TINT, 0.42)
const lightOf = (c: string) => mix(c, '#FFFFFF', 0.45)

const Light = createContext({ rim: '#F498C3' })
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '')

/**
 * A flat, ink-outlined shape with a thin key-light edge on its upper left.
 * `children` are bare SVG shapes (no fill). `base` is the hex used for the light edge
 * when `fill` is a gradient. (`o` and `rim` are kept for older call sites.)
 */
function Cel({ children, fill, base, o = 2.2, sw = 1.1 }: { children: ReactNode; fill: string; base?: string; o?: number; sw?: number; rim?: boolean }) {
  const id = useSvgId()
  const b = base ?? fill
  const e = Math.min(0.75, 0.22 + o * 0.12)
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x="-40" y="-40" width="180" height="180">
        <g fill="#fff">{children}</g>
      </mask>
      {sw > 0 && (
        <g fill={INK} stroke={INK} strokeWidth={sw * 2} strokeLinejoin="round">
          {children}
        </g>
      )}
      <g mask={`url(#${id})`}>
        <g fill={lightOf(b)}>{children}</g>
        <g fill={fill} transform={`translate(${e} ${e * 0.9})`}>
          {children}
        </g>
      </g>
    </g>
  )
}

/** a wavy, cloud-like circle – afro, curls, pompom */
function scallop(cx: number, cy: number, r: number, n: number, amp: number, from = 0, to = 360) {
  const rad = (d: number) => (d * Math.PI) / 180
  const span = to - from
  const step = span / n
  const pt = (a: number, rr: number) => `${(cx + rr * Math.cos(rad(a))).toFixed(2)} ${(cy + rr * Math.sin(rad(a))).toFixed(2)}`
  let d = `M${pt(from, r)}`
  for (let i = 0; i < n; i++) {
    const a = from + i * step
    d += `Q${pt(a + step / 2, r + amp)} ${pt(a + step, r)}`
  }
  return d + (span >= 360 ? 'Z' : '')
}

/** closed Catmull-Rom spline through the points */
function spline(pts: [number, number][]) {
  const n = pts.length
  const p = (i: number) => pts[(i + n) % n]
  const f = (v: number) => v.toFixed(2)
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + 'Z'
}

// ---------------------------------------------------------------- body geometry (portrait space)
const NECK = 'M43.6 52H56.4L57.6 73.5Q50 78 42.4 73.5Z'
const BODY = 'M6 101C7 87 15.5 79.5 30 76.5L42 72.6Q50 76.2 58 72.6L70 76.5C84.5 79.5 93 87 94 101Z'
/** where the key light ends: everything right of this line is in shadow */
const TERM_LINE = 'M55.4-10C56.6 10 57 18 57.6 24C58.6 31 59.6 36 58.6 41.4C57.8 45.4 55.6 47.6 54.6 50.6C53.6 53.6 53.2 56 53.8 59.6C54.6 64 56 68.6 58.6 72.6C61.8 78 63.8 86 64.6 110'
const TERMINATOR = TERM_LINE + 'H140V-10Z'
/** head space → portrait */
const HEAD_T = 'translate(50 19.2) scale(.9) translate(-50 -21.5)'

const BUILD: Record<string, { sx: number; neck: number }> = {
  'build-slim': { sx: 0.88, neck: 0.9 },
  'build-normal': { sx: 1, neck: 1 },
  'build-broad': { sx: 1.09, neck: 1.06 },
  'build-strong': { sx: 1.17, neck: 1.14 },
  'build-hero': { sx: 1.25, neck: 1.2 },
}
const scaleX = (s: number) => `translate(50 0) scale(${s} 1) translate(-50 0)`

// ---------------------------------------------------------------- face shapes (head space)
interface FaceShape {
  cheek: number
  jaw: number
  chin: number
  chinY: number
  corner?: boolean
}
const FACE: Record<string, FaceShape> = {
  'shape-oval': { cheek: 14.8, jaw: 11.6, chin: 5.2, chinY: 67.6 },
  'shape-square': { cheek: 15.2, jaw: 14.1, chin: 7.6, chinY: 67, corner: true },
  'shape-round': { cheek: 15.6, jaw: 13.4, chin: 7, chinY: 66.2 },
  'shape-heart': { cheek: 15.3, jaw: 10.6, chin: 3.8, chinY: 67.8 },
  'shape-long': { cheek: 14.2, jaw: 11.4, chin: 5.4, chinY: 69.2 },
  'shape-strong': { cheek: 15.4, jaw: 14.6, chin: 8.6, chinY: 68.4, corner: true },
}
function headPath(f: FaceShape, grow = 0) {
  const side: [number, number][] = [
    [58.8, 23.2 - grow],
    [64.4 + grow, 30],
    [65.6 + grow, 38.5],
    [50 + f.cheek + grow, 46],
    [50 + (f.cheek + f.jaw) / 2 + grow, 52.6],
    [50 + f.jaw + grow, 58.6 + grow * 0.4],
    ...(f.corner ? ([[50 + f.jaw - 1.6 + grow, f.chinY - 3.6 + grow]] as [number, number][]) : []),
    [50 + f.chin + grow, f.chinY - 1.1 + grow],
  ]
  const mirror = side.map(([x, y]) => [100 - x, y] as [number, number]).reverse()
  return spline([[50, 21.3 - grow], ...side, [50, f.chinY + grow], ...mirror])
}
function earPath(f: FaceShape, side: -1 | 1) {
  const x = 50 + side * (f.cheek - 0.4)
  const s = side
  return `M${x - s * 0.4} 43.4C${x + s * 3.6} 40.6 ${x + s * 5.6} 45.4 ${x + s * 4.2} 49.6C${x + s * 3.4} 52.4 ${x + s * 1.6} 54 ${x - s * 0.6} 52.6Z`
}

// ---------------------------------------------------------------- hair (head space)
interface HairShape {
  back?: ReactNode
  front?: ReactNode
  /** light strands drawn on top of the front shape */
  shine?: string
  /** texture lines on the back hair */
  backShine?: string
  /** shaved sides, drawn on the head at low opacity */
  shaved?: boolean
}

const SLICK_FRONT = 'M33.9 43C32.6 25.5 40 19.4 50 19.4S67.4 25.5 66.1 43C64.6 34 58.6 29.6 50 29.6S35.4 34 33.9 43Z'

const HAIR: Record<string, HairShape> = {
  'hair-buzz': {
    front: <path d="M34.6 40.5C34 26 40.5 20.4 50 20.4S66 26 65.4 40.5C63.6 33.6 58.4 29.6 50 29.6S36.4 33.6 34.6 40.5Z" />,
    shine: 'M40 25.5Q45 23 50 23',
  },
  'hair-side': {
    front: <path d="M33.6 44C31.6 26 39.4 18 51 18C61.6 18 68.8 25 66.4 42.5C65.2 36.2 62.6 31.4 58.6 29.2C52.6 33.6 43.6 35.6 37.4 35C35.6 37.6 34.4 40.6 33.6 44Z" />,
    shine: 'M42 22.5Q50 19.8 58 22.2M40.5 27Q47 25.5 52 26.4',
  },
  'hair-curls': {
    back: <path d={scallop(50, 36, 21, 11, 3.6)} />,
    front: <path d={scallop(50, 33, 15.5, 7, 3.4, 190, 350) + 'Q50 25 34.8 30.3Z'} />,
  },
  'hair-long': {
    back: <path d="M31.6 42C29.6 17.5 70.4 17.5 68.4 42L71.5 86Q64 90 57.5 82H42.5Q36 90 28.5 86Z" />,
    front: <path d="M33.4 47C31.2 26 39 18.6 50 18.6S68.8 26 66.6 47C65.4 38.6 62.2 33 56.4 30.2Q53.4 35.6 50 38.6Q46.6 35.6 43.6 30.2C37.8 33 34.6 38.6 33.4 47Z" />,
    shine: 'M40 24Q45 21.6 49 22.4M54 22.6Q58.5 22.6 61.5 25',
  },
  'hair-bun': {
    back: <path d={scallop(50, 15, 7.6, 8, 1.2)} />,
    front: <path d={SLICK_FRONT} />,
    shine: 'M41 25Q46 22.4 50 22.2M50 22.2Q55 22.4 59 25',
  },
  'hair-mohawk': {
    shaved: true,
    front: <path d="M45 32.5L43.6 22L46.6 23.8L45.6 13.2L49 16.4L50 4.8L52 15.8L55 12.8L54 23.4L57 21.6L55 32.5Q50 29.6 45 32.5Z" />,
    shine: 'M49.4 9L48.6 22',
  },
  'hair-none': {},
  'hair-undercut': {
    shaved: true,
    front: <path d="M35.6 34C34.6 20 46 15.2 56.2 16.2C65.4 17.2 69.2 24 66.2 34C63 28.4 56 26.8 49 27.8C43 28.8 38.6 30.8 35.6 34Z" />,
    shine: 'M44 19.6Q53 16.8 61 20.4',
  },
  'hair-afro': {
    back: <path d={scallop(50, 34, 26, 15, 3.6)} />,
    front: <path d={scallop(50, 32, 16.5, 8, 3.2, 192, 348) + 'Q50 24.4 33.9 28.6Z'} />,
  },
  'hair-ponytail': {
    back: <path d="M62 27C77.5 24.6 83 44 77 66C74.6 75 69 77.4 66.8 71.4C72.6 58.6 70.6 42 61 35.6Z" />,
    front: <path d={SLICK_FRONT} />,
    shine: 'M41 25Q46 22.4 50 22.2M71 40Q74 50 72 60',
  },
  'hair-flattop': {
    shaved: true,
    front: <path d="M34.8 40V21.6Q34.8 16.8 39.6 16.8H60.4Q65.2 16.8 65.2 21.6V40C62.8 33.6 58 30.8 50 30.8S37.2 33.6 34.8 40Z" />,
    shine: 'M39 20H58M38 24.4H44',
  },
  'hair-spacebuns': {
    back: (
      <g>
        <path d={scallop(34.5, 19.5, 7.8, 8, 1.3)} />
        <path d={scallop(65.5, 19.5, 7.8, 8, 1.3)} />
      </g>
    ),
    front: <path d="M33.6 45C31.6 25.6 39.2 19.2 50 19.2S68.4 25.6 66.4 45C65 37 61.4 32 55.6 29.8L50 31.6L44.4 29.8C38.6 32 35 37 33.6 45Z" />,
    shine: 'M40 24.6Q44.4 22 48.4 22.2M52 22.2Q56 22 60 24.6',
  },
  'hair-wolf': {
    back: <path d="M31.4 44C28.6 16.6 71.4 16.6 68.6 44L72.4 64L67 60.6L66.4 70.4L61 63.6L56.4 68H43.6L39 63.6L33.6 70.4L33 60.6L27.6 64Z" />,
    front: <path d="M32.4 46C29.6 21.4 70.4 21.4 67.6 46L64.6 37L62 42.4L59.6 33.6L55.8 40L52 32.4L48.2 40L44.4 33.6L41 41.2L38.4 35.6L35.4 43Z" />,
    shine: 'M40 24Q47 21 54 21.6',
  },
  'hair-pompadour': {
    shaved: true,
    front: <path d="M34 41.5C31.6 24 41.6 11.4 58 11.8C70.4 12.2 74.6 19.6 70.4 26C70 33 67.8 37.4 66.2 41.5C63 32.4 56 29.4 48 30.2C42 31 37 35 34 41.5Z" />,
    shine: 'M42 22Q50 14.6 62 15.4M46 25.6Q53 21 62 21.6',
  },
}

// ---------------------------------------------------------------- outfits

const strands = (xs: number[], top: number, bottom: number, w: number) =>
  xs.map((x) => <rect key={x} x={x - w / 2} y={top} width={w} height={bottom - top} rx={w / 2} />)
const braidMarks = (xs: number[], top: number, bottom: number, w: number) =>
  xs.map((x) => Array.from({ length: Math.floor((bottom - top) / 3.4) }, (_, i) => `M${x - w / 2 + 0.3} ${top + 2 + i * 3.4}l${w / 2 - 0.3} 1.4l${w / 2 - 0.3}-1.4`).join('')).join('')
const BRAIDS = [30.6, 33.8, 37, 63, 66.2, 69.4]
const DREADS = [30.2, 34.4, 38.6, 61.4, 65.6, 69.8]

Object.assign(HAIR, {
  'hair-fade': {
    shaved: true,
    front: <path d="M35.4 37.6C34.6 23.6 40.6 18.2 50 18.2S65.4 23.6 64.6 37.6C62.8 32.2 57.8 29.4 50 29.4S37.2 32.2 35.4 37.6Z" />,
    shine: 'M41 23.4Q46 20.6 52 20.8M45 26.4Q50 24.6 56 25.4',
  },
  'hair-slick': {
    front: <path d="M34 42C32.8 25 40 18.8 50 18.8S67.2 25 66 42C64.6 33.4 58.6 28.6 50 28.6S35.4 33.4 34 42Z" />,
    shine: 'M39.4 30Q44 22.4 52 21.6M43 29Q47 24.4 54 23.6M47 28.6Q51 25.4 58 25.4M57 23Q61 24.6 63 29',
  },
  'hair-bob': {
    back: <path d="M31.6 42C29.8 17.6 70.2 17.6 68.4 42L69.6 63.4Q60 67.6 50 67.2Q40 67.6 30.4 63.4Z" />,
    front: <path d="M33 47C30.8 24.6 39 18.4 50 18.4S69.2 24.6 67 47C66.4 41.4 65.4 37.4 64.2 35.2H35.8C34.6 37.4 33.6 41.4 33 47Z" />,
    shine: 'M40 23.6Q46 20.8 52 21.2M55 21.4Q60 22.4 62.6 25.6',
  },
  'hair-braids': {
    back: <g>{strands(BRAIDS, 34, 90, 3)}</g>,
    front: <path d="M33.8 43C32.6 25.2 40 19 50 19S67.4 25.2 66.2 43C64.6 34.6 58.4 30 50 30S35.4 34.6 33.8 43Z" />,
    shine: 'M44.4 20.6L42.6 30M50 19.4V29.6M55.6 20.6L57.4 30M37.6 27.4L45.6 26.4M54.4 26.4L62.4 27.4',
    backShine: braidMarks(BRAIDS, 36, 88, 3),
  },
  'hair-dreads': {
    back: <g>{strands(DREADS, 32, 86, 3.8)}</g>,
    front: (
      <g>
        <path d="M33.6 44C32 25 40 18.6 50 18.6S68 25 66.4 44C64.4 35.4 58.2 30.4 50 30.4S35.6 35.4 33.6 44Z" />
        <path d={scallop(50, 14.2, 6.4, 7, 1.6)} />
      </g>
    ),
    shine: 'M41 24Q46 21.4 50 21.6M47 12.4Q50 10.6 53 12.4',
    backShine: DREADS.map((x) => `M${x} 40v6M${x} 52v5M${x} 63v6M${x} 75v5`).join(''),
  },
} satisfies Record<string, HairShape>)

// ---------------------------------------------------------------- outfits (portrait space)
function Top({ item, skin }: { item: Item; skin: string }) {
  const { c = '#2f2c3d', c2 = '#F498C3' } = item
  const fold = (d: string, color = shadeOf(c), w = 0.9) => <path d={d} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />
  const body = (
    <Cel fill={c} o={4}>
      <path d={BODY} />
    </Cel>
  )
  const armFolds = fold('M24 88Q27 94 26 101M76 88Q73 94 74 101')
  switch (item.id) {
    case 'top-hoodie':
      return (
        <g>
          {body}
          <Cel fill={c2} o={1.6}>
            <path d="M34.5 75.6Q50 92 65.5 75.6L60.4 72Q50 82.6 39.6 72Z" />
          </Cel>
          <g stroke="#F3EFEF" strokeWidth="1.5" strokeLinecap="round">
            <path d="M46.2 82.4L45.4 93.6M53.8 82.4L54.6 93.6" />
          </g>
          <g fill="#F3EFEF" stroke={INK} strokeWidth=".5">
            <rect x="44.3" y="93.2" width="2.2" height="3" rx=".8" />
            <rect x="53.5" y="93.2" width="2.2" height="3" rx=".8" />
          </g>
          {fold('M34.5 101L37.5 92.6H62.5L65.5 101', shadeOf(c), 1.1)}
          {armFolds}
        </g>
      )
    case 'top-tank':
      return (
        <g>
          <Cel fill={skin} o={4}>
            <path d={BODY} />
          </Cel>
          {fold('M33 82Q38 80 43 81.6M67 82Q62 80 57 81.6', shadeOf(skin), 0.9)}
          <Cel fill={c} o={3}>
            <path d="M33.6 101C34 90 36 81 38.8 74.6L41.6 74.2Q50 84 58.4 74.2L61.2 74.6C64 81 66 90 66.4 101Z" />
          </Cel>
          {fold('M42 92Q46 95 44 101M58 92Q54 95 56 101')}
        </g>
      )
    case 'top-shirt':
    case 'top-hawaii': {
      const collar = item.id === 'top-hawaii' ? '#F3EFEF' : mix(c, '#FFFFFF', 0.5)
      return (
        <g>
          {body}
          <Cel fill={skin} o={1.4} sw={0.8}>
            <path d="M43.4 72.8L50 85L56.6 72.8Q50 75.8 43.4 72.8Z" />
          </Cel>
          {item.id === 'top-hawaii' ? (
            <g>
              {[[22, 86, 0], [33, 95, 40], [64, 90, -30], [76, 82, 20], [58, 99, 10], [28, 80, -20], [84, 95, 50]].map(([x, y, r]) => (
                <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${r})`}>
                  <path d="M0 0C-1-4 2-7 5-7C3-5 2-3 0 0ZM0 0C3-2 7-1 8 2C5 1 3 1 0 0ZM0 0C-3-1-6 1-7 4C-4 2-2 2 0 0Z" fill={c2} opacity=".8" />
                </g>
              ))}
              {[[40, 90], [70, 98], [18, 96], [82, 87]].map(([x, y]) => (
                <g key={`f${x}`} fill="#F498C3" stroke={INK} strokeWidth=".4">
                  <circle cx={x} cy={y - 1.6} r="1.5" />
                  <circle cx={x + 1.6} cy={y} r="1.5" />
                  <circle cx={x} cy={y + 1.6} r="1.5" />
                  <circle cx={x - 1.6} cy={y} r="1.5" />
                  <circle cx={x} cy={y} r=".9" fill="#F2CE83" />
                </g>
              ))}
            </g>
          ) : (
            <g fill={c2}>
              {[[26, 88], [34, 97], [66, 92], [74, 84], [60, 99], [82, 95], [20, 96]].map(([x, y]) => (
                <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />
              ))}
            </g>
          )}
          <Cel fill={collar} o={1.2} sw={0.8}>
            <path d="M42.6 72L50 85L44 88.6L38.6 75.4Z" />
            <path d="M57.4 72L50 85L56 88.6L61.4 75.4Z" />
          </Cel>
          {fold('M50 85V101', shadeOf(c), 0.9)}
          <g fill={mix(c, '#FFFFFF', 0.6)} stroke={INK} strokeWidth=".35">
            <circle cx="51.6" cy="90" r=".8" />
            <circle cx="51.6" cy="96" r=".8" />
          </g>
          {armFolds}
        </g>
      )
    }
    case 'top-tee':
      return (
        <g>
          {body}
          {fold('M42 73Q50 79.4 58 73', shadeOf(c), 1.8)}
          <g transform="translate(50 91)">
            <circle r="6.6" fill={c2} stroke={INK} strokeWidth=".8" />
            <g fill={c}>
              <rect x="-7" y="0.6" width="14" height=".9" />
              <rect x="-7" y="2.6" width="14" height="1.2" />
              <rect x="-7" y="4.8" width="14" height="1.5" />
            </g>
            <path d="M-5.2-1.2C-3-0.6 3-0.6 5.2-1.2" stroke="#F498C3" strokeWidth="1" fill="none" />
          </g>
          {armFolds}
        </g>
      )
    case 'top-bomber':
      return (
        <g>
          {body}
          {fold('M18 90Q30 87 34 92M82 90Q70 87 66 92M30 99Q38 96 44 99M70 99Q62 96 56 99')}
          <path d="M50 80V101" stroke="#C8C2D4" strokeWidth="1.1" />
          <path d="M50 80V101" stroke={INK} strokeWidth=".4" strokeDasharray=".6 .6" />
          <Cel fill={c2} o={1.4} sw={0.9}>
            <path d="M39.6 72.4Q50 79.6 60.4 72.4L62.4 75.6Q50 84.4 37.6 75.6Z" />
          </Cel>
          <g transform="translate(29 87) rotate(-8)">
            <rect x="-3.6" y="-2.6" width="7.2" height="5.2" rx="1" fill={c2} stroke={INK} strokeWidth=".7" />
            <path d="M-2 0h4" stroke={INK} strokeWidth=".7" />
          </g>
        </g>
      )
    case 'top-track':
      return (
        <g>
          {body}
          <g strokeLinecap="round">
            <path d="M31 77.6L15.6 101" stroke={INK} strokeWidth="4.6" />
            <path d="M69 77.6L84.4 101" stroke={INK} strokeWidth="4.6" />
            <path d="M31 77.6L15.6 101M69 77.6L84.4 101" stroke={c2} strokeWidth="2.8" />
            <path d="M33.4 78.6L18.6 101M66.6 78.6L81.4 101" stroke="#F3EFEF" strokeWidth=".7" />
          </g>
          <Cel fill={c} o={1.4} sw={0.9}>
            <path d="M41.4 70.4Q50 74.4 58.6 70.4L60 76.4Q50 81 40 76.4Z" />
          </Cel>
          <path d="M50 78.4V101" stroke="#F3EFEF" strokeWidth="1.1" />
          <path d="M48.6 81.6h2.8" stroke="#F3EFEF" strokeWidth="1.6" />
          <path d="M57 86.6l4.4-1.2" stroke={c2} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      )
    case 'top-leather':
      return (
        <g>
          {body}
          <Cel fill="#E9E6EF" o={1.2} sw={0.8}>
            <path d="M43.4 72.8L50 92L56.6 72.8Q50 76 43.4 72.8Z" />
          </Cel>
          <Cel fill={mix(c, '#FFFFFF', 0.12)} o={1.6} sw={0.9}>
            <path d="M43 72.2L33 80.6L40.6 86.4L37.6 101H45.6L47.6 86Z" />
            <path d="M57 72.2L67 80.6L59.4 86.4L62.4 101H54.4L52.4 86Z" />
          </Cel>
          <path d="M58.6 86.4L63.4 101" stroke="#C8C2D4" strokeWidth="1" />
          <g stroke={c2} strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".9">
            <path d="M22 84Q26 82 30 84M74 88Q78 86 81 88" />
            <path d="M24 92L25.5 100" />
          </g>
          <g fill="#C8C2D4" stroke={INK} strokeWidth=".4">
            <circle cx="35.6" cy="80.6" r=".8" />
            <circle cx="64.4" cy="80.6" r=".8" />
          </g>
        </g>
      )
    case 'top-suit':
    case 'top-gold': {
      const gold = item.id === 'top-gold'
      const shirt = gold ? INK : '#F3EFEF'
      return (
        <g>
          {body}
          <Cel fill={shirt} o={1.2} sw={0.8} rim={gold}>
            <path d="M43 72.6L50 99L57 72.6Q50 76 43 72.6Z" />
          </Cel>
          {gold ? (
            <g fill={c}>
              <circle cx="50" cy="85" r=".8" />
              <circle cx="50" cy="91" r=".8" />
            </g>
          ) : (
            <Cel fill={c2} o={1} sw={0.7}>
              <path d="M48.4 76.2H51.6L51 79H49Z" />
              <path d="M49.1 79H50.9L52.4 91.6L50 95L47.6 91.6Z" />
            </Cel>
          )}
          <Cel fill={gold ? c2 : mix(c, INK, 0.35)} o={1.6} sw={0.9}>
            <path d="M42.8 72.2L35.6 87.6L41.2 89.4L38 101H43.2L49.6 96Z" />
            <path d="M57.2 72.2L64.4 87.6L58.8 89.4L62 101H56.8L50.4 96Z" />
          </Cel>
          <Cel fill={gold ? '#F3EFEF' : c2} o={0.8} sw={0.6}>
            <path d="M63.4 88.4L68.6 86.6L69.4 89.4L64.4 90.6Z" />
          </Cel>
          {gold && (
            <g fill="#FFF6DA">
              <path d="M22 86l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z" />
              <path d="M78 94l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6Z" />
            </g>
          )}
          {armFolds}
        </g>
      )
    }
    case 'top-racer':
      return (
        <g>
          {body}
          <Cel fill={c2} o={1.6} sw={0.9}>
            <path d="M13 92Q50 79 87 92L89 97.6Q50 85 11 97.6Z" />
          </Cel>
          <g stroke="#5FD3E8" strokeWidth="1.1" fill="none">
            <path d="M12.6 100Q50 88 87.4 100" />
          </g>
          <Cel fill={c} o={1.2} sw={0.9}>
            <path d="M41.6 70.6Q50 74.6 58.4 70.6L59.4 76Q50 80.6 40.6 76Z" />
          </Cel>
          <path d="M30 76.6L25 89M70 76.6L75 89" stroke={c2} strokeWidth="2.2" />
          <g transform="translate(60 85)">
            <rect x="-4.6" y="-2" width="9.2" height="4" rx="1" fill="#F3EFEF" stroke={INK} strokeWidth=".6" />
            <path d="M-3 0h6" stroke={c2} strokeWidth="1.2" />
          </g>
        </g>
      )
    case 'top-crew':
    case 'top-mvp':
      return (
        <g>
          {body}
          <Cel fill={c2} o={1} sw={0.8}>
            <path d="M40.6 72.4L50 83L59.4 72.4L61.4 74.4L50 87.6L38.6 74.4Z" />
          </Cel>
          <g strokeLinecap="round">
            <path d="M23.4 79.4L15.4 101M76.6 79.4L84.6 101" stroke={INK} strokeWidth="3.6" />
            <path d="M23.4 79.4L15.4 101M76.6 79.4L84.6 101" stroke={c2} strokeWidth="2" />
          </g>
          {item.id === 'top-mvp' ? (
            <path d="M50 87l2.6 5.4 5.8.7-4.3 4 1.2 5.8-5.3-2.9-5.3 2.9 1.2-5.8-4.3-4 5.8-.7Z" fill={c2} stroke={INK} strokeWidth=".9" strokeLinejoin="round" />
          ) : (
            <text x="50" y="99.5" textAnchor="middle" fontSize="12.5" fill={c2} stroke={INK} strokeWidth=".8" paintOrder="stroke" fontFamily="Anton, Impact, sans-serif">
              SQ
            </text>
          )}
        </g>
      )
    case 'top-turtle':
      return (
        <g>
          {body}
          <Cel fill={c2} o={1.6} sw={0.9}>
            <path d="M42.6 62Q50 64.4 57.4 62L58.4 74.6Q50 79.4 41.6 74.6Z" />
          </Cel>
          <path d="M43 66Q50 68.4 57 66M42.6 70Q50 72.6 57.4 70M45 64v10.6M50 64.6v11.6M55 64v10.6" stroke={shadeOf(c2)} strokeWidth=".55" fill="none" />
          {fold('M30 86Q33 92 32 101M70 86Q67 92 68 101M44 84Q50 86 56 84')}
        </g>
      )
    case 'top-vest':
      return (
        <g>
          <Cel fill={c2} o={4}>
            <path d={BODY} />
          </Cel>
          {fold('M24 88Q27 94 26 101M76 88Q73 94 74 101', shadeOf(c2))}
          <Cel fill={c} o={2.6} sw={0.9}>
            <path d="M33 101C33 90 34.6 81 38 75.2L43.4 73.4L50 89.4L56.6 73.4L62 75.2C65.4 81 67 90 67 101Z" />
          </Cel>
          <Cel fill={mix(c2, '#FFFFFF', 0.2)} o={1} sw={0.7}>
            <path d="M42.6 72.4L50 81.6L57.4 72.4Q50 76 42.6 72.4Z" />
          </Cel>
          <path d="M49.6 80.6L50.4 86L49.4 90L50 94" stroke={'#F498C3'} strokeWidth="1.6" fill="none" />
          <g fill={lightOf(c)} stroke={INK} strokeWidth=".35">
            <circle cx="51.6" cy="92" r=".75" />
            <circle cx="52.2" cy="96" r=".75" />
          </g>
          {fold('M38 92Q42 94 41 101M62 92Q58 94 59 101')}
        </g>
      )
    case 'top-puffer':
      return (
        <g>
          <Cel fill={c} o={4}>
            <path d="M4 101C4.6 86 13 78 28.4 74.6L41 70.6Q50 75 59 70.6L71.6 74.6C87 78 95.4 86 96 101Z" />
          </Cel>
          {fold('M14 86Q30 81 42 82.6M86 86Q70 81 58 82.6M8 94Q28 88 43 90M92 94Q72 88 57 90', shadeOf(c), 1.1)}
          <Cel fill={c} o={2} sw={0.9}>
            <path d="M40.4 68.4Q50 73.4 59.6 68.4L60.8 76.4Q50 82.4 39.2 76.4Z" />
          </Cel>
          <path d="M50 77.4V101" stroke={c2} strokeWidth="1.3" />
          <path d="M50 77.4V101" stroke={lightOf(c)} strokeWidth=".4" strokeDasharray="1 1" />
          <rect x="48.8" y="78" width="2.4" height="3.6" rx=".6" fill={c2} stroke={INK} strokeWidth=".4" />
          <path d="M42 98h4M54 98h4" stroke={shadeOf(c)} strokeWidth=".9" />
        </g>
      )
    case 'top-kimono':
      return (
        <g>
          {body}
          <Cel fill={skin} o={1.2} sw={0.8}>
            <path d="M43.4 72.8L50 88L56.6 72.8Q50 75.8 43.4 72.8Z" />
          </Cel>
          <g fill={c2} opacity=".55">
            {[[22, 88], [30, 96], [70, 90], [80, 84], [64, 99], [86, 96], [16, 95]].map(([x, y]) => (
              <path key={`${x}${y}`} d={`M${x} ${y - 2}q1.4 1.4 0 2q-1.4-.6 0-2ZM${x - 2} ${y}q1.4-1.4 2 0q-.6 1.4-2 0ZM${x + 2} ${y}q-1.4-1.4-2 0q.6 1.4 2 0ZM${x} ${y + 2}q1.4-1.4 0-2q-1.4.6 0 2Z`} />
            ))}
          </g>
          <Cel fill={c2} o={1.4} sw={0.9}>
            <path d="M41.8 72.2L37.4 74.4L48.4 101H53.6Z" />
            <path d="M58.2 72.2L62.6 74.4L54.4 94.6L51.8 88.6Z" />
          </Cel>
          <path d="M33 92H67" stroke={INK} strokeWidth="3.4" />
          <path d="M33 92H67" stroke={c2} strokeWidth="2" />
          {armFolds}
        </g>
      )
    default: // top-jacket, top-denim
      return (
        <g>
          {body}
          <Cel fill={c2} o={1.6} sw={0.9}>
            <path d="M41.4 72.8Q50 77 58.6 72.8L56.4 101H43.6Z" />
          </Cel>
          <path d="M44.6 87Q50 89.6 55.4 87" stroke={shadeOf(c2)} strokeWidth=".9" fill="none" />
          <Cel fill={c} o={1.8} sw={0.9}>
            <path d="M42 72.4L34.2 78.6L40.4 84.4L38.2 101H44.8Z" />
            <path d="M58 72.4L65.8 78.6L59.6 84.4L61.8 101H55.2Z" />
          </Cel>
          {armFolds}
        </g>
      )
  }
}

// ---------------------------------------------------------------- neck items
function Neck({ item }: { item: Item }) {
  const c = item.c ?? '#F2CE83'
  switch (item.id) {
    case 'neck-chain':
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M42.6 73.4Q50 86 57.4 73.4" stroke={INK} strokeWidth="2.4" />
          <path d="M42.6 73.4Q50 86 57.4 73.4" stroke={c} strokeWidth="1.2" />
          <path d="M42.6 73.4Q50 86 57.4 73.4" stroke={shadeOf(c)} strokeWidth="1.2" strokeDasharray=".5 1.1" />
        </g>
      )
    case 'neck-scarf':
      return (
        <g>
          <Cel fill={c} o={1.6} sw={0.9}>
            <path d="M54.6 78L60.4 98.6L54.2 99.6L51.4 80.2Z" />
          </Cel>
          <Cel fill={c} o={2} sw={1}>
            <path d="M37.6 69.2Q50 78.4 62.4 69.2L64.6 75.6Q50 86.6 35.4 75.6Z" />
          </Cel>
          <g stroke={shadeOf(c)} strokeWidth=".9" fill="none">
            <path d="M40 74.6Q50 81 60 74.6" />
            <path d="M55.4 86L58.6 85.2M56.4 91L59.6 90.2" />
          </g>
        </g>
      )
    case 'neck-palm':
      return (
        <g>
          <path d="M42.8 73.4Q50 84.6 57.2 73.4" stroke={c} strokeWidth=".8" fill="none" />
          <g transform="translate(50 84.2)">
            <circle r="3.6" fill={INK} />
            <circle r="2.8" fill={c} />
            <path d="M0 2V-.6M0-.6q-1.8-1.2-2.4.4M0-.6q1.8-1.2 2.4.4M0-.4q-1 .3-1.2 1.4M0-.4q1 .3 1.2 1.4" stroke={INK} strokeWidth=".55" fill="none" strokeLinecap="round" />
          </g>
        </g>
      )
    case 'neck-gold':
      return (
        <g>
          <Cel fill={c} o={0.9} sw={0.55}>
            {Array.from({ length: 13 }, (_, i) => {
              const t = i / 12
              return <ellipse key={i} cx={41 + 18 * t} cy={73.4 + Math.sin(t * Math.PI) * 9.4} rx="1.9" ry="1.6" />
            })}
          </Cel>
          <Cel fill={c} o={1.4} sw={0.8}>
            <circle cx="50" cy="88.4" r="4.4" />
          </Cel>
          <path d="M50 85.4l.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.4 2.1-.3Z" fill={shadeOf(c)} />
        </g>
      )
    default:
      return null
  }
}

// ---------------------------------------------------------------- beards

// ---------------------------------------------------------------- head items & glasses (head space)
function Head({ item }: { item: Item }) {
  const { c = '#A18AFF', c2 } = item
  switch (item.id) {
    case 'head-cap':
      return (
        <g>
          <Cel fill={c} o={2.2}>
            <path d="M32.6 37.6C32.4 21.6 40.4 16 50 16S67.6 21.6 67.4 37.6Z" />
          </Cel>
          <path d="M50 16.4V37M41.6 18.6Q40 27 40.8 37.2M58.4 18.6Q60 27 59.2 37.2" stroke={shadeOf(c)} strokeWidth=".8" fill="none" />
          <Cel fill={c2 ?? shadeOf(c)} o={1.4}>
            <path d="M31 35.4H73.6Q76.4 39.6 69 41.2H31Z" />
          </Cel>
          <circle cx="50" cy="16.4" r="1.6" fill="#F498C3" stroke={INK} strokeWidth=".6" />
          <g transform="translate(50 28)">
            <rect x="-4.4" y="-3" width="8.8" height="6" rx="1.2" fill="#F3EFEF" stroke={INK} strokeWidth=".6" />
            <text y="1.9" textAnchor="middle" fontSize="5" fill={INK} fontFamily="Anton, Impact, sans-serif">
              SQ
            </text>
          </g>
        </g>
      )
    case 'head-phones':
      return (
        <g>
          <path d="M31.6 44C30.4 18.4 69.6 18.4 68.4 44" stroke={INK} strokeWidth="4.4" fill="none" />
          <path d="M31.6 44C30.4 18.4 69.6 18.4 68.4 44" stroke="#3a3650" strokeWidth="2.4" fill="none" />
          <Cel fill={c} o={1.6}>
            <rect x="26.6" y="39.4" width="8.6" height="13.6" rx="3.8" />
            <rect x="64.8" y="39.4" width="8.6" height="13.6" rx="3.8" />
          </Cel>
          <path d="M28.6 43v6M70.4 43v6" stroke="#fff" strokeWidth=".8" opacity=".55" strokeLinecap="round" />
        </g>
      )
    case 'head-beanie':
      return (
        <g>
          <Cel fill={c} o={2}>
            <path d={scallop(50, 13.6, 4.4, 9, 1)} />
          </Cel>
          <Cel fill={c} o={2.4}>
            <path d="M32.6 36C31.4 20 40 14.6 50 14.6S68.6 20 67.4 36Z" />
          </Cel>
          <g stroke={shadeOf(c)} strokeWidth=".7">
            {[38, 43, 48, 53, 58, 63].map((x) => (
              <path key={x} d={`M${x} ${x < 50 ? 20 - (x - 38) * 0.35 : 16 + (x - 50) * 0.35}V33`} />
            ))}
          </g>
          <Cel fill={mix(c, INK, 0.18)} o={1.4}>
            <rect x="30.6" y="31.6" width="38.8" height="8" rx="3.2" />
          </Cel>
          <g stroke={shadeOf(mix(c, INK, 0.18))} strokeWidth=".6">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d={`M${33.6 + i * 3} 33V38.6`} />
            ))}
          </g>
        </g>
      )
    case 'head-bandana':
      return (
        <g>
          <Cel fill={c} o={1.4}>
            <path d="M66 33.6L76.4 30L74.6 35.4L79.6 40L68.4 39Z" />
          </Cel>
          <Cel fill={c} o={1.6}>
            <path d="M32.4 34.6Q50 25 67.6 34.6L68.2 40Q50 30.4 31.8 40Z" />
          </Cel>
          <g fill="#F3EFEF">
            {[[38, 34.6], [44, 32], [50, 31.2], [56, 32], [62, 34.6]].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r=".75" />
            ))}
          </g>
          <path d="M36 36.6Q50 30 64 36.6" stroke="#F3EFEF" strokeWidth=".5" strokeDasharray="1 1" fill="none" />
        </g>
      )
    case 'head-bucket':
      return (
        <g>
          <Cel fill={c} o={2.2}>
            <path d="M34.6 33.6Q34 16 50 16Q66 16 65.4 33.6Z" />
          </Cel>
          <Cel fill={mix(c, INK, 0.12)} o={1.6}>
            <path d="M23.4 36.4Q50 26.4 76.6 36.4Q75 42.4 50 39.6Q25 42.4 23.4 36.4Z" />
          </Cel>
          <path d="M35 30.6Q50 27.4 65 30.6" stroke={shadeOf(c)} strokeWidth=".8" fill="none" strokeDasharray="1.2 .9" />
        </g>
      )
    case 'head-visor':
      return (
        <g>
          <defs>
            <linearGradient id="visorG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#5FD3E8" />
              <stop offset="1" stopColor={c} />
            </linearGradient>
          </defs>
          <rect x="29.6" y="39.4" width="40.8" height="10.4" rx="5.2" fill={INK} />
          <rect x="30.6" y="40.4" width="38.8" height="8.4" rx="4.2" fill="url(#visorG)" opacity=".85" />
          <path d="M33.6 42.4h15M56 42.4h4" stroke="#fff" strokeWidth="1" opacity=".75" strokeLinecap="round" />
          <path d="M31 46.6Q50 50 69 46.6" stroke={INK} strokeWidth=".5" opacity=".4" fill="none" />
        </g>
      )
    case 'head-crown':
      return (
        <g>
          <Cel fill={c} o={1.8}>
            <path d="M35.6 27.4L36.8 11.6L43.6 19.2L50 7.4L56.4 19.2L63.2 11.6L64.4 27.4Z" />
          </Cel>
          <path d="M36.2 24.4H63.8" stroke={shadeOf(c)} strokeWidth="1" />
          <g stroke={INK} strokeWidth=".5">
            <circle cx="50" cy="21.4" r="2" fill="#F498C3" />
            <circle cx="42.4" cy="22.4" r="1.4" fill="#A18AFF" />
            <circle cx="57.6" cy="22.4" r="1.4" fill="#80D5AF" />
          </g>
          <path d="M38.6 15.2l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5Z" fill="#FFF6DA" />
        </g>
      )
    default:
      return null
  }
}

// ---------------------------------------------------------------- glasses
function Face({ item }: { item: Item }) {
  const c = item.c ?? '#F2CE83'
  switch (item.id) {
    case 'face-shades':
      return (
        <g>
          <defs>
            <linearGradient id="shadesG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2a2540" />
              <stop offset=".55" stopColor={INK} />
              <stop offset="1" stopColor="#4a2340" />
            </linearGradient>
          </defs>
          <path
            d="M35.2 41.6h12.4v5.4a3.6 3.6 0 0 1-3.6 3.6h-5.2a3.6 3.6 0 0 1-3.6-3.6ZM52.4 41.6h12.4v5.4a3.6 3.6 0 0 1-3.6 3.6h-5.2a3.6 3.6 0 0 1-3.6-3.6Z"
            fill="url(#shadesG)"
            stroke={INK}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M37 43.4l3.4 3.4M39.8 43.2l2.4 2.4M54.2 43.4l3.4 3.4M57 43.2l2.4 2.4" stroke="#F498C3" strokeWidth=".8" opacity=".8" strokeLinecap="round" />
          <path d="M47.6 43.4h4.8M35.2 42.6l-1.8-.4M64.8 42.6l1.8-.4" stroke={INK} strokeWidth="1.5" />
        </g>
      )
    case 'face-round':
      return (
        <g fill="none">
          <g stroke={INK} strokeWidth="2.4">
            <circle cx="43" cy="45.6" r="5" />
            <circle cx="57" cy="45.6" r="5" />
            <path d="M48 45.2Q50 44 52 45.2" />
          </g>
          <g stroke={c} strokeWidth="1.1">
            <circle cx="43" cy="45.6" r="5" fill="#F3EFEF" fillOpacity=".14" />
            <circle cx="57" cy="45.6" r="5" fill="#F3EFEF" fillOpacity=".14" />
            <path d="M48 45.2Q50 44 52 45.2" />
          </g>
          <path d="M40 43.4l2-1.6M54 43.4l2-1.6" stroke="#fff" strokeWidth=".7" opacity=".7" strokeLinecap="round" />
        </g>
      )
    case 'face-heart':
      return (
        <g>
          <Cel fill={c} o={1.2} sw={0.8}>
            {[43, 57].map((x) => (
              <path key={x} d={`M${x} 51C${x - 7.6} 45.8 ${x - 6.4} 39.4 ${x - 3} 40C${x - 1.3} 40.3 ${x} 41.8 ${x} 42.6C${x} 41.8 ${x + 1.3} 40.3 ${x + 3} 40C${x + 6.4} 39.4 ${x + 7.6} 45.8 ${x} 51Z`} />
            ))}
          </Cel>
          <path d="M48.6 44h2.8" stroke={INK} strokeWidth="1.3" />
          <path d="M39.2 43.2q1-1.6 2.4-1.6M53.2 43.2q1-1.6 2.4-1.6" stroke="#fff" strokeWidth=".8" fill="none" opacity=".8" strokeLinecap="round" />
        </g>
      )
    case 'face-aviator':
      return (
        <g>
          <defs>
            <linearGradient id="aviG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3a2f5c" />
              <stop offset=".6" stopColor="#B55A8A" />
              <stop offset="1" stopColor="#FFAD76" />
            </linearGradient>
          </defs>
          <g fill="url(#aviG)" stroke={INK} strokeWidth="1.9" strokeLinejoin="round">
            <path d="M35.2 41.4h11.6c0 5.2-1.6 9-5.8 9s-5.8-4.2-5.8-9Z" />
            <path d="M53.2 41.4h11.6c0 4.8-1.6 9-5.8 9s-5.8-3.8-5.8-9Z" />
          </g>
          <g fill="none" stroke={c} strokeWidth=".9">
            <path d="M35.2 41.4h11.6c0 5.2-1.6 9-5.8 9s-5.8-4.2-5.8-9Z" />
            <path d="M53.2 41.4h11.6c0 4.8-1.6 9-5.8 9s-5.8-3.8-5.8-9Z" />
            <path d="M46.8 42.2Q50 40.6 53.2 42.2M46.4 41.2H53.6" />
          </g>
          <path d="M37.4 43.4l3.2-1M55.4 43.4l3.2-1" stroke="#fff" strokeWidth=".9" opacity=".7" strokeLinecap="round" />
        </g>
      )
    case 'face-led':
      return (
        <g>
          <circle cx="50" cy="45.6" r="0" />
          <rect x="33.4" y="40.6" width="33.2" height="9.4" rx="2.8" fill={INK} stroke={INK} strokeWidth="1" />
          <rect x="33.4" y="40.6" width="33.2" height="9.4" rx="2.8" fill={c} opacity=".12" />
          <g fill={c}>
            {Array.from({ length: 7 }, (_, i) => (
              <rect key={i} x={35.6 + i * 4.2} y="43.2" width="2.6" height="4.2" rx=".6" opacity={i % 2 ? 0.5 : 1} />
            ))}
          </g>
          <path d="M33.4 42.6h33.2" stroke={c} strokeWidth=".5" opacity=".6" />
        </g>
      )
    default:
      return null
  }
}

// ---------------------------------------------------------------- portrait
/** view 'face' crops to the head – for thumbnails of hair, eyes, glasses … */

// ---------------------------------------------------------------- face (head space)
/** one expression = lids, brows and mouth together */
interface Expr {
  /** upper-lid midpoint (43.2 = wide open), per eye: [left, right] */
  lid: [number, number]
  /** lower-lid midpoint (47.8 = relaxed) */
  low: [number, number]
  /** brow offsets: [inner, outer] dy per eye; negative = up */
  brow: [[number, number], [number, number]]
  mouth: 'cool' | 'smile' | 'grin' | 'flat' | 'smirk' | 'frown'
  closed?: 'right'
}
const EXPR: Record<string, Expr> = {
  'eyes-classic': { lid: [44.1, 44.1], low: [47.5, 47.5], brow: [[0.3, 0], [0.3, 0]], mouth: 'cool' },
  'eyes-happy': { lid: [43.5, 43.5], low: [46.5, 46.5], brow: [[-0.8, -0.5], [-0.8, -0.5]], mouth: 'grin' },
  'eyes-chill': { lid: [45, 45], low: [47.6, 47.6], brow: [[0, 0.4], [0, 0.4]], mouth: 'smile' },
  'eyes-focus': { lid: [44.4, 44.4], low: [47, 47], brow: [[1.4, -0.4], [1.4, -0.4]], mouth: 'flat' },
  'eyes-smirk': { lid: [43.8, 44.2], low: [47.5, 47.2], brow: [[0.2, 0.2], [-1.2, -1.4]], mouth: 'smirk' },
  'eyes-wink': { lid: [43.7, 47], low: [47.4, 47], brow: [[-0.4, -0.6], [0.6, 0.6]], mouth: 'smirk', closed: 'right' },
  'eyes-boss': { lid: [44.8, 44.8], low: [47.3, 47.3], brow: [[1, 0.6], [0.2, -0.6]], mouth: 'frown' },
  'eyes-star': { lid: [43.4, 43.4], low: [47.4, 47.4], brow: [[-0.6, -0.3], [-0.6, -0.3]], mouth: 'smile' },
  'eyes-neon': { lid: [44.2, 44.2], low: [47.4, 47.4], brow: [[0.6, 0], [0.6, 0]], mouth: 'smirk' },
}

const EYE_Y = 45.6
const q = (a: number, b: number, m: number) => 2 * m - (a + b) / 2 // quadratic control for a given midpoint

function Eye({ cx, side, e, iris, iris2, skin, mk, star, neon, closed }: { cx: number; side: -1 | 1; e: Expr; iris: string; iris2?: string; skin: string; mk: string; star: boolean; neon: boolean; closed: boolean }) {
  const id = useSvgId()
  const n = side === -1 ? 0 : 1
  const ix = cx - side * 3.7 // inner corner
  const ox = cx + side * 3.9 // outer corner
  const iy = 46
  const oy = 45.2
  const lid = e.lid[n]
  const low = e.low[n]
  const upper = `M${ix} ${iy}Q${cx + side * 0.2} ${q(iy, oy, lid)} ${ox} ${oy}`
  const shape = `${upper}Q${cx - side * 0.2} ${q(iy, oy, low)} ${ix} ${iy}Z`
  const liner = mk === 'mk-liner' || mk === 'mk-wing' || mk === 'mk-neon' || mk === 'mk-smokey' || mk === 'mk-glitter'
  const lash = mk === 'mk-neon' ? (ITEM['mk-neon'].c as string) : INK
  const flick = mk === 'mk-wing' ? `M${ox - side * 0.6} ${oy - 0.2}L${ox + side * 3.4} ${oy - 2.6}L${ox + side * 0.6} ${oy + 0.5}Z` : `M${ox - side * 0.8} ${oy}Q${ox + side * 0.6} ${oy - 0.3} ${ox + side * 1.5} ${oy - 1.2}`
  if (closed) {
    return (
      <g>
        <path d={`M${ix} ${iy}Q${cx} ${iy + 2.2} ${ox} ${oy}`} stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        <path d={`M${ox - side * 0.4} ${oy + 0.2}l${side * 1.4} -.4`} stroke={INK} strokeWidth=".9" strokeLinecap="round" />
      </g>
    )
  }
  return (
    <g>
      {mk === 'mk-smokey' && <path d={`M${ix - side * 0.4} ${iy}Q${cx} ${lid - 4.6} ${ox + side * 1.6} ${oy - 0.6}Q${cx} ${lid + 0.4} ${ix} ${iy}Z`} fill={ITEM['mk-smokey'].c} opacity=".75" />}
      {mk === 'mk-glitter' && <path d={`M${ix} ${iy - 0.2}Q${cx} ${lid - 4} ${ox + side} ${oy - 0.4}Q${cx} ${lid} ${ix} ${iy}Z`} fill="#F2CE83" opacity=".55" />}
      {/* lid crease */}
      <path d={`M${ix + side * 0.6} ${iy - 1.9}Q${cx} ${Math.min(lid, 43.4) - 2.4} ${ox - side * 0.2} ${oy - 1.8}`} stroke={mix(skin, INK, 0.38)} strokeWidth=".55" fill="none" strokeLinecap="round" opacity=".8" />
      <clipPath id={id}>
        <path d={shape} />
      </clipPath>
      <path d={shape} fill="#EDE7E4" />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx + side * 0.15} cy={EYE_Y} r="2.15" fill={n === 1 && iris2 ? iris2 : iris} />
        <circle cx={cx + side * 0.15} cy={EYE_Y} r="2.15" fill="none" stroke={mix(n === 1 && iris2 ? iris2 : iris, INK, 0.55)} strokeWidth=".55" />
        <circle cx={cx + side * 0.15} cy={EYE_Y + 0.7} r="1.3" fill={mix(n === 1 && iris2 ? iris2 : iris, '#FFFFFF', 0.3)} opacity=".5" />
        <circle cx={cx + side * 0.15} cy={EYE_Y} r=".95" fill={INK} />
        {/* the upper lid casts a shadow over the eyeball */}
        <path d={`M${ix - 1} ${iy - 3}L${ox + 1} ${oy - 3}L${ox + 1} ${oy + 0.6}Q${cx} ${q(iy, oy, lid) + 1.9} ${ix - 1} ${iy + 0.6}Z`} fill={SHADOW_TINT} opacity=".28" />
        {star ? (
          <path d={`M${cx - 0.5} ${EYE_Y - 1.9}l.38 .95.98.08-.75.62.25.97-.86-.53-.86.53.25-.97-.75-.62.98-.08Z`} fill="#FFF6D8" />
        ) : (
          <circle cx={cx - 0.65} cy={EYE_Y - 0.75} r=".55" fill="#fff" />
        )}
      </g>
      {neon && <circle cx={cx + side * 0.15} cy={EYE_Y} r="2.6" fill="none" stroke={iris} strokeWidth=".6" opacity=".7" style={{ filter: `drop-shadow(0 0 1.2px ${iris})` }} />}
      {/* lash line */}
      <path d={upper} stroke={lash} strokeWidth={liner ? 1.7 : 1.25} fill="none" strokeLinecap="round" />
      {mk === 'mk-wing' ? <path d={flick} fill={INK} /> : <path d={flick} stroke={lash} strokeWidth={liner ? 1.2 : 0.9} fill="none" strokeLinecap="round" />}
      <path d={`M${ix + side * 0.8} ${iy + 0.3}Q${cx} ${q(iy, oy, low) + 0.35} ${ox - side * 0.4} ${oy + 0.4}`} stroke={liner ? lash : mix(skin, INK, 0.45)} strokeWidth={liner ? 0.6 : 0.5} fill="none" strokeLinecap="round" opacity=".85" />
      {/* under-eye */}
      <path d={`M${ix + side * 0.4} ${iy + 1.9}Q${cx} ${low + 2.4} ${ox - side * 0.6} ${oy + 1.6}`} stroke={mix(skin, SHADOW_TINT, 0.3)} strokeWidth=".45" fill="none" strokeLinecap="round" opacity=".7" />
      {e.mouth === 'grin' && <path d={`M${cx - side * 1.8} ${iy + 3}Q${cx} ${iy + 3.8} ${cx + side * 2.4} ${iy + 2.8}`} stroke={mix(skin, INK, 0.35)} strokeWidth=".5" fill="none" strokeLinecap="round" />}
    </g>
  )
}

const BROW: Record<string, { w: [number, number, number]; arch: number; flat?: boolean }> = {
  'brow-natural': { w: [1.5, 1.25, 0.5], arch: 1.4 },
  'brow-thick': { w: [2.2, 1.9, 0.9], arch: 1.2 },
  'brow-thin': { w: [0.95, 0.75, 0.3], arch: 1.6 },
  'brow-straight': { w: [1.6, 1.3, 0.6], arch: 0.4, flat: true },
  'brow-arched': { w: [1.4, 1.1, 0.4], arch: 2.4 },
  'brow-slit': { w: [1.6, 1.3, 0.5], arch: 1.4 },
  'brow-double': { w: [1.6, 1.3, 0.5], arch: 1.4 },
}
function Brow({ cx, side, id, dy, color, skin }: { cx: number; side: -1 | 1; id: string; dy: [number, number]; color: string; skin: string }) {
  const b = BROW[id] ?? BROW['brow-natural']
  const ix = cx - side * 4.4
  const px = cx + side * 1.2
  const ox = cx + side * 5.4
  const iy = 41.2 + dy[0]
  const oy = 41.4 + dy[1]
  const py = Math.min(iy, oy) - b.arch + (dy[0] + dy[1]) * 0.15
  const [wi, wm, wo] = b.w
  const d = `M${ix} ${iy}Q${px - side * 1.6} ${py - 0.3} ${px} ${py}Q${ox - side * 1.8} ${py + 0.1} ${ox} ${oy}L${ox - side * 0.2} ${oy + wo}Q${ox - side * 2} ${py + wm + 0.2} ${px} ${py + wm}Q${ix + side * 1.6} ${py + wi + 0.3} ${ix + side * 0.1} ${iy + wi}Z`
  const cuts = id === 'brow-slit' ? [2.6] : id === 'brow-double' ? [1.9, 3.3] : []
  return (
    <g>
      <path d={d} fill={color} stroke={mix(color, INK, 0.5)} strokeWidth=".3" strokeLinejoin="round" />
      {cuts.map((c) => (
        <path key={c} d={`M${cx + side * c - 0.2} ${py - 1.4}l${side * 0.5} ${wm + 2.6}`} stroke={skin} strokeWidth=".55" />
      ))}
    </g>
  )
}

const NOSE: Record<string, { w: number; ty: number; hook?: number; up?: boolean; kink?: boolean }> = {
  'nose-straight': { w: 2.7, ty: 53.4 },
  'nose-small': { w: 2.2, ty: 52.4 },
  'nose-wide': { w: 3.7, ty: 53.6 },
  'nose-hook': { w: 2.7, ty: 54, hook: 1.5 },
  'nose-button': { w: 2.5, ty: 52.2, up: true },
  'nose-boxer': { w: 3.2, ty: 53.6, kink: true },
}
function Nose({ id, skin }: { id: string; skin: string }) {
  const n = NOSE[id] ?? NOSE['nose-straight']
  const { w, ty } = n
  const sh = mix(skin, SHADOW_TINT, 0.38)
  const ink = mix(skin, INK, 0.62)
  const bridge = n.kink
    ? `M51.4 44.6L52.4 47.6L51.4 49.4L${50 + w * 0.7} ${ty - 1.8}`
    : `M51.4 44.6C${51.6 + (n.hook ?? 0)} ${47 + (n.hook ? 1 : 0)} ${50 + w * 0.6} ${ty - 3} ${50 + w * 0.75} ${ty - 1.6}`
  return (
    <g>
      {/* shadow side of the nose and the shadow it casts */}
      <path d={`${bridge}Q${50 + w + 0.6} ${ty - 0.4} ${50 + w * 0.6} ${ty + 0.5}L${50 + 0.4} ${ty + 0.8}C${51.2} ${ty - 2} ${51.6} ${47} ${50.8} 44.6Z`} fill={sh} opacity=".75" />
      <path d={`M${50 - w * 0.5} ${ty + 1.2}Q${50.8} ${ty + 2.8} ${50 + w * 0.9} ${ty + 1.1}Q${50.6} ${ty + 1.6} ${50 - w * 0.5} ${ty + 1.2}Z`} fill={sh} opacity=".7" />
      {/* bridge line on the light side */}
      <path d={`M48.6 45.2Q48.4 ${ty - 4.6} 48.2 ${ty - 2.6}`} stroke={sh} strokeWidth=".45" fill="none" opacity=".5" strokeLinecap="round" />
      {/* tip, wings and nostrils */}
      <path
        d={`M${50 - w} ${ty - 1.4}Q${50 - w - 0.6} ${ty + 0.4} ${50 - w * 0.42} ${ty + 0.5}Q50 ${ty + (n.up ? 0.4 : 1.3)} ${50 + w * 0.42} ${ty + 0.5}Q${50 + w + 0.6} ${ty + 0.4} ${50 + w} ${ty - 1.4}`}
        stroke={ink}
        strokeWidth=".75"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {(n.up || w > 3) && (
        <g fill={mix(skin, INK, 0.7)} opacity=".75">
          <ellipse cx={50 - w * 0.42} cy={ty + 0.1} rx=".75" ry=".42" />
          <ellipse cx={50 + w * 0.42} cy={ty + 0.1} rx=".75" ry=".42" />
        </g>
      )}
      <ellipse cx={49.2} cy={ty - 1.5} rx=".9" ry=".55" fill={lightOf(skin)} opacity=".55" />
    </g>
  )
}

const LIPS: Record<string, { m: number; up: number; lo: number }> = {
  'lips-natural': { m: 4.5, up: 1.3, lo: 1.6 },
  'lips-full': { m: 4.7, up: 1.9, lo: 2.4 },
  'lips-thin': { m: 4.3, up: 0.8, lo: 1 },
  'lips-wide': { m: 5.6, up: 1.3, lo: 1.7 },
}
const MOUTH_Y = 59
function Mouth({ id, kind, skin, color, chrome }: { id: string; kind: Expr['mouth']; skin: string; color?: string; chrome?: boolean }) {
  const L = LIPS[id] ?? LIPS['lips-natural']
  const y = MOUTH_Y
  const m = kind === 'grin' ? L.m + 0.6 : L.m
  // mouth corners (left, right) and the dip of the line
  const [cl, cr, dip] = {
    cool: [0.1, -0.55, 0.25],
    smile: [-0.9, -0.9, 0.7],
    grin: [-1.3, -1.3, 0],
    flat: [0.25, 0.25, 0],
    smirk: [0.3, -1.4, 0.3],
    frown: [0.55, 0.45, -0.15],
  }[kind] as [number, number, number]
  const lx = 50 - m
  const rx = 50 + m
  const ly = y + cl
  const ry = y + cr
  const lip = color ?? mix(skin, '#A2414F', 0.33)
  const upperLip = mix(lip, INK, 0.18)
  const line = `M${lx} ${ly}Q50 ${y + dip * 2} ${rx} ${ry}`
  const upper = `M${lx} ${ly}C${50 - m * 0.55} ${y - L.up * 0.9} ${48.8} ${y - L.up - 0.3} 50 ${y - L.up + 0.35}C${51.2} ${y - L.up - 0.3} ${50 + m * 0.55} ${y - L.up * 0.9} ${rx} ${ry}Q50 ${y + dip * 2} ${lx} ${ly}Z`
  const lowerY = y + (kind === 'grin' ? 3.6 : 0) + L.lo
  const lower = `M${lx + 0.3} ${ly + 0.1}Q50 ${lowerY * 2 - y - (cl + cr) / 2 - L.lo * 0.2} ${rx - 0.3} ${ry + 0.1}Q50 ${y + dip * 2 + (kind === 'grin' ? 3.6 : 0)} ${lx + 0.3} ${ly + 0.1}Z`
  return (
    <g>
      {/* shadow under the lower lip */}
      <ellipse cx="50.6" cy={lowerY + 1.6} rx={m * 0.5} ry=".9" fill={mix(skin, SHADOW_TINT, 0.38)} opacity=".55" />
      {kind === 'grin' && (
        <g>
          <path d={`M${lx} ${ly}Q50 ${y + 0.2} ${rx} ${ry}Q50 ${y + 7.4} ${lx} ${ly}Z`} fill="#3A1822" />
          <path d={`M${lx + 0.8} ${ly + 0.2}Q50 ${y + 0.3} ${rx - 0.8} ${ry + 0.2}L${rx - 1.6} ${ry + 1.5}Q50 ${y + 2.4} ${lx + 1.6} ${ly + 1.5}Z`} fill="#F3EFEF" />
        </g>
      )}
      <path d={lower} fill={chrome ? 'url(#chrome)' : lip} />
      <path d={upper} fill={chrome ? 'url(#chrome)' : upperLip} />
      <ellipse cx="49" cy={lowerY - 0.6} rx={m * 0.28} ry=".4" fill="#fff" opacity={chrome ? 0.8 : 0.28} />
      <path d={kind === 'grin' ? `M${lx} ${ly}Q50 ${y + 0.4} ${rx} ${ry}` : line} stroke={mix(lip, INK, 0.6)} strokeWidth=".8" fill="none" strokeLinecap="round" />
      {(kind === 'smirk' || kind === 'smile' || kind === 'grin') && <path d={`M${rx + 0.2} ${ry - 0.1}q.9-.4 1.1-1.3`} stroke={mix(skin, INK, 0.45)} strokeWidth=".55" fill="none" strokeLinecap="round" />}
      {(kind === 'smile' || kind === 'grin') && <path d={`M${lx - 0.2} ${ly - 0.1}q-.9-.4-1.1-1.3`} stroke={mix(skin, INK, 0.45)} strokeWidth=".55" fill="none" strokeLinecap="round" />}
    </g>
  )
}

/** jaw area for beards: the face grown a little, below the cheek line, minus the mouth */
function BeardShape({ f, id, fill, base, uid }: { f: FaceShape; id: string; fill: string; base: string; uid: string }) {
  if (id === 'beard-none') return null
  const mid = `${uid}${id.replace(/\W/g, '')}`
  const head = headPath(f, 1.1)
  const stache = `M44.4 57.9C45.4 55.4 48.4 55.4 50 56.4C51.6 55.4 54.6 55.4 55.6 57.9C54.4 58.6 52.6 57.6 50 57.8C47.4 57.6 45.6 58.6 44.4 57.9Z`
  if (id === 'beard-moustache') {
    return (
      <Cel fill={fill} base={base} o={1.2} sw={0.5}>
        <path d={stache} />
      </Cel>
    )
  }
  const region =
    id === 'beard-goatee' ? (
      <g>
        <path d={stache} />
        <path d={`M45.4 61.6Q50 60.4 54.6 61.6Q55 ${f.chinY - 1} 50 ${f.chinY + 1.6}Q45 ${f.chinY - 1} 45.4 61.6Z`} />
      </g>
    ) : (
      <path d={head} />
    )
  const cut =
    id === 'beard-goatee' ? null : (
      <path d="M20 0H80V46C72 47 67 49.4 64.4 52.8C62 56.4 58 56.2 55.6 56.2Q50 54.4 44.4 56.2C42 56.2 38 56.4 35.6 52.8C33 49.4 28 47 20 46Z" fill="#000" />
    )
  const mouthHole = <ellipse cx="50" cy={MOUTH_Y + 0.6} rx="5" ry="1.9" fill="#000" />
  const stubble = id === 'beard-stubble'
  return (
    <g>
      <mask id={mid} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <g fill="#fff">{region}</g>
        {cut}
        {!stubble && id !== 'beard-goatee' && mouthHole}
      </mask>
      <g mask={`url(#${mid})`}>
        {stubble ? (
          <g>
            <rect width="100" height="100" fill={base} opacity=".22" />
            <rect width="100" height="100" fill={`url(#dots${uid})`} opacity=".55" />
          </g>
        ) : (
          <g>
            <rect width="100" height="100" fill={INK} />
            <path d={id === 'beard-goatee' ? '' : headPath(f, 0.2)} fill={fill} />
            {id === 'beard-goatee' && <rect width="100" height="100" fill={fill} />}
            <path d="M40 60q1 3 .4 6M45 63q.6 3 0 5.6M55 63q-.6 3 0 5.6M60 60q-1 3-.4 6M37 55q1 2.6.6 5M63 55q-1 2.6-.6 5M42.4 64q.8 2.4.2 4.4M50 66.4v2.6M57.6 64q-.8 2.4-.2 4.4M39 52q.6 2 .2 3.6M61 52q-.6 2-.2 3.6" stroke={lightOf(base)} strokeWidth=".45" fill="none" opacity=".45" strokeLinecap="round" />
          </g>
        )}
      </g>
      {!stubble && (
        <Cel fill={fill} base={base} o={1.2} sw={0.5}>
          <path d={stache} />
        </Cel>
      )}
    </g>
  )
}

function Makeup({ id, skin }: { id: string; skin: string }) {
  switch (id) {
    case 'mk-blush':
      return (
        <g fill={ITEM['mk-blush'].c} opacity=".3">
          <ellipse cx="39.4" cy="52" rx="3.6" ry="1.9" />
          <ellipse cx="60.6" cy="52" rx="3.6" ry="1.9" />
        </g>
      )
    case 'mk-glitter':
      return (
        <g fill="#FFF3C9">
          {[[37.6, 49.6], [39.6, 50.8], [41.8, 49.9], [58.2, 49.9], [60.4, 50.8], [62.4, 49.6], [38.6, 42.4], [61.4, 42.4]].map(([x, y]) => (
            <path key={`${x}${y}`} d={`M${x} ${y - 0.8}l.22.58.58.22-.58.22-.22.58-.22-.58-.58-.22.58-.22Z`} />
          ))}
        </g>
      )
    case 'mk-war':
      return (
        <g fill={INK} opacity=".88">
          <path d="M35.8 50.4H45L44.4 52.2H36.2Z" />
          <path d="M55 50.4H64.2L63.8 52.2H55.6Z" />
        </g>
      )
    default:
      return void skin
  }
}

function Marks({ id, skin }: { id: string; skin: string }) {
  const dark = mix(skin, '#5A2E1E', 0.55)
  switch (id) {
    case 'mark-freckles':
      return (
        <g fill={dark} opacity=".55">
          {[[38, 51], [40, 52.6], [41.8, 51.2], [43.4, 52.4], [39.4, 54], [46.6, 50.6], [53.4, 50.6], [56.6, 52.4], [58.2, 51.2], [60, 52.6], [62, 51], [60.6, 54]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r=".38" />
          ))}
        </g>
      )
    case 'mark-mole':
      return <circle cx="55.6" cy="56.6" r=".6" fill={mix(skin, INK, 0.7)} />
    case 'mark-plaster':
      return (
        <g transform="translate(60.4 51.6) rotate(-24)">
          <rect x="-3.6" y="-1.3" width="7.2" height="2.6" rx="1.1" fill="#F2D6B8" stroke={INK} strokeWidth=".45" />
          <rect x="-1.2" y="-1.3" width="2.4" height="2.6" fill="#E3BC98" />
          <g fill="#C79F7C">
            <circle cx="-2.4" cy="-.4" r=".2" />
            <circle cx="-2.4" cy=".5" r=".2" />
            <circle cx="2.4" cy="-.4" r=".2" />
            <circle cx="2.4" cy=".5" r=".2" />
          </g>
        </g>
      )
    case 'mark-scar':
      return (
        <g stroke={mix(skin, '#9C4E4E', 0.5)} strokeLinecap="round" fill="none">
          <path d="M37.4 50.2L42.6 56" strokeWidth=".9" />
          <path d="M38.2 52.6l1.6-1.2M39.6 54.2l1.6-1.2M41 55.6l1.4-1" strokeWidth=".45" />
        </g>
      )
    case 'mark-eyescar':
      return (
        <g stroke={mix(skin, '#9C4E4E', 0.45)} strokeLinecap="round" fill="none">
          <path d="M57.2 37.8L59.4 50.4" strokeWidth=".85" />
          <path d="M57.2 37.8L59.4 50.4" stroke={lightOf(skin)} strokeWidth=".3" />
        </g>
      )
    case 'mark-tear':
      return <path d="M38.4 49.4q-.9 1.4-.1 2.1t1-.4q-.1-.9-.9-1.7Z" fill={INK} opacity=".85" />
    case 'mark-star':
      return <path d="M64.4 44.6l.55 1.4 1.5.1-1.16.96.37 1.46-1.26-.8-1.26.8.37-1.46-1.16-.96 1.5-.1Z" fill={ITEM['mark-star'].c} stroke={INK} strokeWidth=".3" />
    default:
      return null
  }
}

/** earrings hang from both lobes (head space) */
function Earrings({ id, f }: { id: string; f: FaceShape }) {
  const item = it(id)
  const c = item.c ?? '#F2CE83'
  const lobes = [-1, 1].map((s) => [50 + s * (f.cheek + 1.4), 52.9] as const)
  const each = (fn: (x: number, y: number, s: number) => ReactNode) => lobes.map(([x, y], n) => <g key={n}>{fn(x, y, n === 0 ? -1 : 1)}</g>)
  switch (id) {
    case 'ear-stud':
      return <g>{each((x, y) => <circle cx={x} cy={y} r=".85" fill={c} stroke={INK} strokeWidth=".35" />)}</g>
    case 'ear-hoops':
    case 'ear-gold': {
      const r = id === 'ear-gold' ? 3.6 : 2.2
      return (
        <g>
          {each((x, y) => (
            <g>
              <circle cx={x} cy={y + r} r={r} fill="none" stroke={INK} strokeWidth={id === 'ear-gold' ? 2.1 : 1.4} />
              <circle cx={x} cy={y + r} r={r} fill="none" stroke={c} strokeWidth={id === 'ear-gold' ? 1.2 : 0.7} />
            </g>
          ))}
        </g>
      )
    }
    case 'ear-cross':
      return <g>{each((x, y) => <path d={`M${x} ${y}v4.6M${x - 1.2} ${y + 1.6}h2.4`} stroke={c} strokeWidth=".7" style={{ paintOrder: 'stroke' }} />)}</g>
    case 'ear-multi':
      return (
        <g>
          {each((x, y, s) => (
            <g>
              <circle cx={x + s * 0.6} cy={y - 2.4} r=".6" fill={c} stroke={INK} strokeWidth=".3" />
              <circle cx={x + s * 1.4} cy={y - 4.8} r=".6" fill={c} stroke={INK} strokeWidth=".3" />
              <circle cx={x} cy={y + 1.2} r="1.2" fill="none" stroke={c} strokeWidth=".55" />
            </g>
          ))}
        </g>
      )
    case 'ear-pearl':
      return (
        <g>
          {each((x, y) => (
            <g>
              <path d={`M${x} ${y}v1.4`} stroke="#F2CE83" strokeWidth=".4" />
              <circle cx={x} cy={y + 2.6} r="1.3" fill={c} stroke={INK} strokeWidth=".35" />
              <circle cx={x - 0.4} cy={y + 2.2} r=".35" fill="#fff" />
            </g>
          ))}
        </g>
      )
    case 'ear-feather':
      return (
        <g>
          {each((x, y, s) => (
            <g transform={`rotate(${s * 8} ${x} ${y})`}>
              <path d={`M${x} ${y}v1`} stroke="#F2CE83" strokeWidth=".4" />
              <path d={`M${x} ${y + 1}q1.8 3.4 0 8q-1.8-4.6 0-8Z`} fill={c} stroke={INK} strokeWidth=".35" />
              <path d={`M${x} ${y + 1.6}v6.8`} stroke={mix(c, INK, 0.4)} strokeWidth=".3" />
            </g>
          ))}
        </g>
      )
    case 'ear-diamond':
      return (
        <g>
          {each((x, y) => (
            <g>
              <path d={`M${x} ${y - 1.4}l1.3 1.4-1.3 1.4-1.3-1.4Z`} fill={c} stroke={INK} strokeWidth=".35" />
              <path d={`M${x + 1.6} ${y - 2}l.25.6.6.25-.6.25-.25.6-.25-.6-.6-.25.6-.25Z`} fill="#fff" />
            </g>
          ))}
        </g>
      )
    default:
      return null
  }
}

/** neck & collarbone tattoos (portrait space, drawn on the neck before the top) */
function Tattoo({ id }: { id: string }) {
  const item = it(id)
  const ink = '#2C2A44'
  switch (id) {
    case 'tat-dots':
      return (
        <g fill={ink} opacity=".8">
          <circle cx="54.6" cy="61" r=".6" />
          <circle cx="55.2" cy="63.4" r=".6" />
          <circle cx="55.8" cy="65.8" r=".6" />
        </g>
      )
    case 'tat-rose':
      return (
        <g transform="translate(54.4 65.4) rotate(-12)" opacity=".92">
          <path d="M-2.6 3.4q-.8-2.6 1.2-3.6M-1.4 3.6q2.6-.6 3.4 1.6" stroke={ink} strokeWidth=".45" fill="none" />
          <path d="M-3.4 2.8q.4-1.6 2-1.2q-.8 1.4-2 1.2ZM.4 4q1.4-1 2.4.2q-1.4 1-2.4-.2Z" fill="#3F7A55" stroke={ink} strokeWidth=".3" />
          <circle r="2.4" fill={item.c} stroke={ink} strokeWidth=".45" />
          <path d="M-1.2-.4q1.2-1.4 2.2 0q-.6 1.4-1.8.8M-.6.8q1 .6 1.8-.2" stroke={ink} strokeWidth=".35" fill="none" />
        </g>
      )
    case 'tat-stars':
      return (
        <g fill="none" stroke={ink} strokeWidth=".45" opacity=".9">
          {[[44.6, 66.6, 1.4], [45.6, 63, 1], [46.2, 60.2, 0.7]].map(([x, y, r]) => (
            <path
              key={y}
              d={Array.from({ length: 5 }, (_, i) => {
                const a = (-90 + i * 144) * (Math.PI / 180)
                return `${i ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`
              }).join('') + 'Z'}
              fill={y > 65 ? ink : 'none'}
            />
          ))}
        </g>
      )
    case 'tat-script':
      return (
        <text x="55.4" y="66" fontSize="2.9" fill={ink} fontFamily="'Brush Script MT', 'Segoe Script', cursive" fontStyle="italic" transform="rotate(-80 55.4 66)" opacity=".9">
          Loyal
        </text>
      )
    case 'tat-wings':
      return (
        <g fill="none" stroke={ink} strokeWidth=".45" opacity=".9">
          <path d="M49 66.6q-3-.4-5.4-3q2.4.6 3.6.2q-2-.8-3.2-2.8q2.6 1.2 4.6 1.2M51 66.6q3-.4 5.4-3q-2.4.6-3.6.2q2-.8 3.2-2.8q-2.6 1.2-4.6 1.2" />
          <circle cx="50" cy="66.4" r=".8" fill={ink} />
        </g>
      )
    case 'tat-tiger':
      return (
        <g fill={ink} opacity=".85">
          <path d="M53.6 58.6q2.6 1 3.4 3.2q-2.2-1-3.6-.8ZM53.4 62.6q2.8.8 3.8 3q-2.4-.8-3.8-.6ZM53.6 66.6q2.6.6 3.8 2.6q-2.4-.6-3.8-.4Z" />
          <path d="M55.6 60.8l.9-.4M55.8 64.8l.9-.4" stroke={item.c} strokeWidth=".6" />
        </g>
      )
    case 'tat-dragon':
      return (
        <g fill="none" opacity=".92">
          <path d="M44.4 70q-1.6-3.6.6-6.4q2-2.4.4-5.6" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M44.4 70q-1.6-3.6.6-6.4q2-2.4.4-5.6" stroke={item.c} strokeWidth=".8" strokeLinecap="round" />
          <path d="M44.2 66.8l-1-.4M45.6 63l-.9-.8M45.8 60.4l1-.3" stroke={ink} strokeWidth=".4" />
          <path d="M45.4 58q-.2-1.6 1.2-2.2l-.2 1.2 1.2.2Z" fill={item.c} stroke={ink} strokeWidth=".35" />
        </g>
      )
    case 'tat-crew':
      return (
        <g transform="translate(55.4 64.6) rotate(8)">
          <path d="M0-2.4l2.1 1.2v2.4L0 2.4l-2.1-1.2v-2.4Z" fill="none" stroke={item.c} strokeWidth=".55" />
          <text y=".9" fontSize="2.2" textAnchor="middle" fill={item.c} fontFamily="Anton, Impact, sans-serif">
            SQ
          </text>
        </g>
      )
    default:
      return null
  }
}

// ---------------------------------------------------------------- portrait
/** view 'face' crops to the head – for thumbnails of hair, eyes, glasses … */
export function AvatarArt({ config, className, view = 'full' }: { config: AvatarConfig | unknown; className?: string; view?: 'full' | 'face' }) {
  const uid = useSvgId()
  const a = normalizeAvatar(config)
  const skin = it(a.skin).c ?? '#D49E79'
  const skinShade = shadeOf(skin)
  const hc = it(a.hairColor)
  const hairBase = hc.c ?? '#1B1922'
  const hairFill = hc.c2 ? `url(#hc${uid})` : hairBase
  const hair = HAIR[a.hair] ?? {}
  const f = FACE[a.faceShape] ?? FACE['shape-oval']
  const build = BUILD[a.build] ?? BUILD['build-normal']
  const e = EXPR[a.eyes] ?? EXPR['eyes-classic']
  const eyeItem = it(a.eyeColor)
  const iris = a.eyes === 'eyes-neon' ? '#F498C3' : (eyeItem.c ?? '#6B4128')
  const browColor = a.hair === 'hair-none' || a.hair === 'hair-buzz' ? mix(hairBase === '#E9E6EF' ? '#8C8494' : hairBase, skin, 0.25) : mix(hairBase, INK, 0.25)
  const rim = RIM[a.scene] ?? '#F498C3'
  const head = headPath(f)
  /** chin in portrait space */
  const chin = 19.2 + 0.9 * (f.chinY - 21.5)
  const lips = a.makeup === 'mk-red' || a.makeup === 'mk-berry' ? it(a.makeup).c : undefined
  const shine = hair.shine && <path d={hair.shine} stroke={lightOf(hairBase)} strokeWidth="1" fill="none" strokeLinecap="round" opacity=".7" />
  const char = `char${uid}`
  return (
    <Light.Provider value={{ rim }}>
      <svg viewBox={view === 'face' ? '23 11 54 54' : '0 0 100 100'} className={className} role="img" aria-label="Charakter">
        <defs>
          {hc.c2 && (
            <linearGradient id={`hc${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={hc.c} />
              <stop offset="1" stopColor={hc.c2} />
            </linearGradient>
          )}
          <linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F3F6FF" />
            <stop offset=".5" stopColor="#8E98B2" />
            <stop offset="1" stopColor="#DDE3F2" />
          </linearGradient>
          <pattern id={`dots${uid}`} width="1.1" height="1.1" patternUnits="userSpaceOnUse">
            <circle cx=".55" cy=".55" r=".22" fill={mix(hairBase, INK, 0.3)} />
          </pattern>
          <mask id={`head${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <path d={head} fill="#fff" />
          </mask>
          <clipPath id={`term${uid}`}>
            <path d={TERMINATOR} />
          </clipPath>
          <clipPath id={`band${uid}`}>
            <path d={TERMINATOR} transform="translate(-2.6 0)" />
          </clipPath>
          <pattern id={`ht${uid}`} width="1.3" height="1.3" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <circle cx=".65" cy=".65" r=".34" fill="#fff" />
          </pattern>
          <mask id={`htm${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <rect width="100" height="100" fill={`url(#ht${uid})`} />
          </mask>
          {/* the whole figure as one flat colour – for the shadow and the light edges */}
          <filter id={`shade${uid}`} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
            <feFlood floodColor="#7262B4" />
            <feComposite in2="SourceAlpha" operator="in" />
          </filter>
          <filter id={`rim${uid}`} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
            <feOffset in="SourceAlpha" dx="-1.5" dy=".4" result="o" />
            <feComposite in="SourceAlpha" in2="o" operator="out" result="edge" />
            <feFlood floodColor={rim} />
            <feComposite in2="edge" operator="in" />
          </filter>
        </defs>
        <Scene item={it(a.scene)} uid={uid} />

        <g id={char}>
          {hair.back && (
            <g transform={HEAD_T}>
              <Cel fill={hairFill} base={hairBase} o={2.6}>
                {hair.back}
              </Cel>
              {hair.backShine && <path d={hair.backShine} stroke={mix(hairBase, INK, 0.45)} strokeWidth=".5" fill="none" strokeLinecap="round" />}
            </g>
          )}

          {/* neck with the jaw's shadow, and its tattoo */}
          <g transform={scaleX(build.neck)}>
            <Cel fill={skin} o={2}>
              <path d={NECK} />
            </Cel>
            <path d={`M43 53Q50 ${chin + 1} 57 53V${chin - 1}Q50 ${chin + 6} 43 ${chin - 1}Z`} fill={skinShade} opacity=".9" />
            <path d="M48.6 66.6Q50 68.2 51.4 66.6" stroke={skinShade} strokeWidth=".5" fill="none" />
          </g>
          <Tattoo id={a.tattoo} />

          <g transform={scaleX(build.sx)}>
            <Top item={it(a.top)} skin={skin} />
            <Neck item={it(a.neck)} />
          </g>

          <g transform={HEAD_T}>
            {/* ears */}
            <Cel fill={skin} o={1.4}>
              <path d={earPath(f, -1)} />
              <path d={earPath(f, 1)} />
            </Cel>
            <path d={`M${50 - f.cheek - 1.4} 45.4Q${50 - f.cheek - 2.8} 47.6 ${50 - f.cheek - 1.2} 50M${50 + f.cheek + 1.4} 45.4Q${50 + f.cheek + 2.8} 47.6 ${50 + f.cheek + 1.2} 50`} stroke={skinShade} strokeWidth=".7" fill="none" strokeLinecap="round" />

            <Cel fill={skin} o={1.6} sw={1}>
              <path d={head} />
            </Cel>
            <g mask={`url(#head${uid})`}>
              {/* modelling: temples, eye sockets, cheekbones, chin */}
              <g fill={skinShade}>
                <path d={`M${50 + f.cheek - 3.6} 40C${50 + f.cheek - 1} 46 ${50 + f.cheek - 2.6} 51 ${50 + f.jaw - 2.8} 56.4C${50 + f.jaw} 56 ${50 + f.cheek + 2} 49 ${50 + f.cheek + 2} 42Z`} opacity=".5" />
                <path d={`M${50 - f.cheek + 3.4} 51.6Q${50 - f.cheek + 6} 55.6 ${50 - f.jaw + 4.4} 58Q${50 - f.cheek + 3} 56.4 ${50 - f.cheek + 1.2} 51.6Z`} opacity=".35" />
                <ellipse cx="43" cy="44.4" rx="4.8" ry="2.6" opacity=".22" />
                <ellipse cx="57" cy="44.4" rx="4.8" ry="2.6" opacity=".22" />
                <path d={`M46.4 ${f.chinY - 3.8}Q50 ${f.chinY - 2.6} 53.6 ${f.chinY - 3.8}Q50 ${f.chinY - 1.6} 46.4 ${f.chinY - 3.8}Z`} opacity=".35" />
              </g>
              <path d={`M38.2 50.6Q41 49 44.2 49.8`} stroke={lightOf(skin)} strokeWidth="1" fill="none" opacity=".35" strokeLinecap="round" />
              {f.corner && <path d={`M50 ${f.chinY - 2.6}v1.6`} stroke={skinShade} strokeWidth=".5" opacity=".8" />}
              {hair.shaved && <path d="M34.8 41C34.4 27.6 41.6 21.6 50 21.6S65.6 27.6 65.2 41C63 33.6 58 30 50 30S37 33.6 34.8 41Z" fill={hairBase} opacity=".32" />}
              {hair.shaved && <path d="M34.8 41C34.4 27.6 41.6 21.6 50 21.6S65.6 27.6 65.2 41C63 33.6 58 30 50 30S37 33.6 34.8 41Z" fill={`url(#dots${uid})`} opacity=".5" />}
              {/* the hair casts a shadow onto the forehead */}
              {hair.front && (
                <g fill={skinShade} transform="translate(1.2 1.8)" opacity=".85">
                  {hair.front}
                </g>
              )}
              <Makeup id={a.makeup} skin={skin} />
              <Marks id={a.marks} skin={skin} />
            </g>

            <Nose id={a.nose} skin={skin} />
            <Mouth id={a.lips} kind={e.mouth} skin={skin} color={lips} chrome={a.makeup === 'mk-chrome'} />
            <BeardShape f={f} id={a.beard} fill={hairFill} base={hairBase} uid={uid} />
            <Eye cx={43} side={-1} e={e} iris={iris} iris2={eyeItem.c2} skin={skin} mk={a.makeup} star={a.eyes === 'eyes-star'} neon={a.eyes === 'eyes-neon'} closed={false} />
            <Eye cx={57} side={1} e={e} iris={iris} iris2={eyeItem.c2} skin={skin} mk={a.makeup} star={a.eyes === 'eyes-star'} neon={a.eyes === 'eyes-neon'} closed={e.closed === 'right'} />
            <Brow cx={43} side={-1} id={a.brows} dy={e.brow[0]} color={browColor} skin={skin} />
            <Brow cx={57} side={1} id={a.brows} dy={e.brow[1]} color={browColor} skin={skin} />
            {a.marks === 'mark-eyescar' && <Marks id="mark-eyescar" skin={skin} />}

            {hair.front && (
              <Cel fill={hairFill} base={hairBase} o={1.8}>
                {hair.front}
              </Cel>
            )}
            {shine}
            <Earrings id={a.ear} f={f} />
            <Head item={it(a.head)} />
            <Face item={it(a.face)} />
          </g>
        </g>

        {/* lighting: violet shadow (with a halftone edge) over the right side, neon rim light on its outline */}
        <g clipPath={`url(#band${uid})`} style={{ mixBlendMode: 'multiply' }}>
          <g mask={`url(#htm${uid})`}>
            <use href={`#${char}`} filter={`url(#shade${uid})`} />
          </g>
        </g>
        <g clipPath={`url(#term${uid})`} style={{ mixBlendMode: 'multiply' }}>
          <use href={`#${char}`} filter={`url(#shade${uid})`} />
        </g>
        <g clipPath={`url(#term${uid})`}>
          <use href={`#${char}`} filter={`url(#rim${uid})`} />
        </g>
      </svg>
    </Light.Provider>
  )
}

export function Avatar({ profile, size = 48, ring, className = '' }: { profile: Pick<Profile, 'avatar' | 'avatarUrl' | 'playerName'> & { look?: Profile['look'] }; size?: number; ring?: string; className?: string }) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full bg-asphalt ${className}`}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}, 0 0 18px ${ring}55` : undefined }}
    >
      {profile.avatarUrl ? (
        <img src={profile.avatarUrl} alt={profile.playerName} className="h-full w-full object-cover" draggable={false} />
      ) : profile.look ? (
        // the real 3D character, drawn once and cached; the 2D portrait stands in meanwhile
        <Thumb3D avatar={profile.avatar} look={profile.look} view="portrait" className="h-full w-full bg-[radial-gradient(circle_at_50%_30%,#3a3350,#1b1924)]" />
      ) : (
        <AvatarArt config={profile.avatar} className="h-full w-full" />
      )}
    </div>
  )
}

/** Avatar with a circular level-progress ring */
export function LevelAvatar({ profile, size = 56, progress, level }: { profile: Profile; size?: number; progress: number; level: number }) {
  const r = size / 2 + 4
  const c = 2 * Math.PI * r
  return (
    <div className="relative" style={{ width: size + 12, height: size + 12 }}>
      <svg className="absolute inset-0 -rotate-90 overflow-visible" width={size + 12} height={size + 12} style={{ filter: 'drop-shadow(0 0 4px rgb(242 206 131 / .55))' }}>
        <circle cx={(size + 12) / 2} cy={(size + 12) / 2} r={r} stroke="rgb(243 239 239 / .12)" strokeWidth="3" fill="none" />
        <circle
          cx={(size + 12) / 2}
          cy={(size + 12) / 2}
          r={r}
          stroke="var(--color-gold)"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, progress)))}
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute" style={{ inset: 6 }}>
        <Avatar profile={profile} size={size} />
      </div>
      <div className="display absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-md bg-gold px-1.5 py-0.5 text-[11px] text-midnight">{level}</div>
    </div>
  )
}
