import { createContext, useContext, useId, type ReactNode } from 'react'
import type { Profile } from '../lib/types'
import { ITEM, normalizeAvatar, type AvatarConfig, type Item } from '../game/wardrobe'

/*
 * The character portrait – one 100×100 SVG in a comic-poster style:
 * thick ink outlines, hard cel shading (light from the top left) and a neon rim light
 * on the shadow side that takes its colour from the scene.
 *
 * Shapes are written once, without fill, and handed to <Cel>, which draws them
 * as outline → rim → shadow → lit base.
 *
 * Layers: scene → hair (back) → neck/body/top → neck item → head → beard → face → hair (front) → head item → glasses
 */

const INK = '#13121A'
const SHADOW_TINT = '#3A2766'
const it = (id: string): Item => ITEM[id] ?? { id, slot: 'skin', name: '', price: 0, rarity: 'basic' }

// ---------------------------------------------------------------- colour helpers
const hex = (h: string) => {
  const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function mix(a: string, b: string, t: number) {
  const A = hex(a)
  const B = hex(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const shadeOf = (c: string) => mix(c, SHADOW_TINT, 0.42)
const lightOf = (c: string) => mix(c, '#FFFFFF', 0.45)

const Light = createContext({ rim: '#F498C3' })
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '')

/**
 * Cel-shaded shape: `children` are bare SVG shapes (no fill). They are drawn as
 * outline, rim light, shadow and lit base. `base` is the hex used for the shadow
 * when `fill` is a gradient.
 */
function Cel({ children, fill, base, o = 2.2, sw = 1.1, rim = true }: { children: ReactNode; fill: string; base?: string; o?: number; sw?: number; rim?: boolean }) {
  const id = useSvgId()
  const light = useContext(Light)
  const b = base ?? fill
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140">
        <g fill="#fff">{children}</g>
      </mask>
      {sw > 0 && (
        <g fill={INK} stroke={INK} strokeWidth={sw * 2} strokeLinejoin="round">
          {children}
        </g>
      )}
      <g mask={`url(#${id})`}>
        <g fill={rim ? light.rim : shadeOf(b)}>{children}</g>
        <g fill={shadeOf(b)} transform={`translate(${-o * 0.32} ${-o * 0.3})`}>
          {children}
        </g>
        <g fill={fill} transform={`translate(${-o} ${-o * 1.1})`}>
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

// ---------------------------------------------------------------- body geometry
const HEAD = 'M34.5 41C34.5 27.5 41.5 21.5 50 21.5S65.5 27.5 65.5 41C65.5 50 63.5 56.5 59 61C56 64 53 65.8 50 65.8S44 64 41 61C36.5 56.5 34.5 50 34.5 41Z'
const EAR_L = 'M35.4 43.2C31.2 41 29.6 45.6 30.8 49C31.6 51.4 33.8 52.4 35.8 51.2Z'
const EAR_R = 'M64.6 43.2C68.8 41 70.4 45.6 69.2 49C68.4 51.4 66.2 52.4 64.2 51.2Z'
const NECK = 'M43.2 55H56.8L57.8 73.5Q50 78 42.2 73.5Z'
const BODY = 'M6 101C7 87 15.5 79.5 30 76.5L42 72.6Q50 76.2 58 72.6L70 76.5C84.5 79.5 93 87 94 101Z'

// ---------------------------------------------------------------- scenes
const RIM: Record<string, string> = {
  'scene-dusk': '#FFAD76',
  'scene-peach': '#F498C3',
  'scene-violet': '#F498C3',
  'scene-mint': '#A18AFF',
  'scene-gold': '#F498C3',
  'scene-night': '#A18AFF',
  'scene-palms': '#F498C3',
  'scene-skyline': '#F498C3',
  'scene-grid': '#5FD3E8',
  'scene-duo': '#F498C3',
  'scene-legend': '#F2CE83',
}

function RetroSun({ uid, cx = 50, cy = 50, r = 24, top, bottom, gaps = true }: { uid: string; cx?: number; cy?: number; r?: number; top: string; bottom: string; gaps?: boolean }) {
  return (
    <g>
      <defs>
        <linearGradient id={`sun${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
        <mask id={`sunm${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <rect width="100" height="100" fill="#fff" />
          {gaps &&
            [0, 1, 2, 3, 4].map((i) => {
              const y = cy + 2 + i * 4.6
              return <rect key={i} x="0" y={y} width="100" height={0.9 + i * 0.55} fill="#000" />
            })}
        </mask>
      </defs>
      <circle cx={cx} cy={cy} r={r + 6} fill={top} opacity=".18" />
      <circle cx={cx} cy={cy} r={r} fill={`url(#sun${uid})`} mask={`url(#sunm${uid})`} />
    </g>
  )
}

function Palm({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} fill={INK}>
      <path d="M-1.2 60C-0.5 40 1 20 4 0L6 .6C3.5 20 2.4 40 2 60Z" />
      <path d="M5 0C-4-6-14-4-20 3C-12-1-5-1 4 2Z" />
      <path d="M5 0C0-10-8-14-15-13C-8-10-3-6 3.5 1.5Z" />
      <path d="M5 0C9-9 17-12 24-10C17-8 11-4 6 1.5Z" />
      <path d="M5 0C14-4 22-1 27 6C20 2 13 1 5.5 2.5Z" />
      <path d="M5 0C10 3 13 9 13 16C10 10 7 6 4.5 2Z" />
    </g>
  )
}

function Halftone({ uid, color = INK, opacity = 0.35, from = 55 }: { uid: string; color?: string; opacity?: number; from?: number }) {
  return (
    <g>
      <defs>
        <pattern id={`ht${uid}`} width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle cx="1.3" cy="1.3" r=".55" fill={color} />
        </pattern>
        <linearGradient id={`htg${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id={`htm${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <rect y={from} width="100" height={100 - from} fill={`url(#htg${uid})`} />
        </mask>
      </defs>
      <rect width="100" height="100" fill={`url(#ht${uid})`} mask={`url(#htm${uid})`} opacity={opacity} />
    </g>
  )
}

function Scene({ item, uid }: { item: Item; uid: string }) {
  const c = item.c ?? '#F498C3'
  const c2 = item.c2 ?? '#A18AFF'
  const sky = (
    <defs>
      <linearGradient id={`sc${uid}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={c2} />
        <stop offset=".62" stopColor={c} />
        <stop offset="1" stopColor={mix(c, INK, 0.25)} />
      </linearGradient>
      <radialGradient id={`vg${uid}`} cx=".5" cy=".45" r=".75">
        <stop offset=".55" stopColor={INK} stopOpacity="0" />
        <stop offset="1" stopColor={INK} stopOpacity=".55" />
      </radialGradient>
    </defs>
  )
  const vignette = <rect width="100" height="100" fill={`url(#vg${uid})`} />
  const bg = <rect width="100" height="100" fill={`url(#sc${uid})`} />

  switch (item.id) {
    case 'scene-night':
      return (
        <g>
          {sky}
          {bg}
          <g fill="#F3EFEF">
            {[[12, 12, 0.7], [24, 26, 0.5], [80, 10, 0.8], [70, 30, 0.5], [90, 40, 0.6], [8, 44, 0.5], [40, 8, 0.6]].map(([x, y, r]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r={r} opacity=".8" />
            ))}
          </g>
          <circle cx="78" cy="20" r="8" fill="#F3EFEF" opacity=".9" />
          <circle cx="81.5" cy="17.5" r="7.2" fill={c2} />
          <path d="M0 100V70H7V64H14V72H20V58H27V68H73V60H80V52H86V66H93V62H100V100Z" fill={INK} opacity=".55" />
          {vignette}
        </g>
      )
    case 'scene-palms':
      return (
        <g>
          {sky}
          {bg}
          <RetroSun uid={uid} cy={54} r={26} top="#FFE3A3" bottom="#F498C3" />
          <rect y="72" width="100" height="28" fill={INK} opacity=".35" />
          <Halftone uid={uid} />
          <Palm x={6} y={46} s={0.95} />
          <Palm x={94} y={52} s={0.8} flip />
          {vignette}
        </g>
      )
    case 'scene-skyline':
      return (
        <g>
          {sky}
          {bg}
          <RetroSun uid={uid} cy={58} r={22} top="#FFAD76" bottom="#F498C3" />
          <path d="M0 100V60H6V50H13V63H19V40H26V56H32V68H68V48H74V34H81V52H88V44H95V60H100V100Z" fill={INK} opacity=".88" />
          <g fill="#F2CE83">
            {[[2, 64], [8, 54], [8, 58], [15, 66], [21, 44], [21, 50], [27, 60], [70, 52], [76, 38], [76, 44], [83, 56], [90, 48], [96, 64]].map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="1.8" height="2" opacity=".85" />
            ))}
          </g>
          {vignette}
        </g>
      )
    case 'scene-grid':
      return (
        <g>
          {sky}
          {bg}
          <RetroSun uid={uid} cy={50} r={22} top="#F2CE83" bottom="#F498C3" />
          <path d="M0 64L14 52L24 58L38 46L50 60L62 48L76 57L88 50L100 60V64Z" fill={INK} opacity=".9" />
          <rect y="64" width="100" height="36" fill={INK} />
          <g stroke="#F498C3" strokeWidth=".6">
            {[66, 69, 73, 78, 85, 94].map((y) => (
              <path key={y} d={`M0 ${y}H100`} opacity=".8" />
            ))}
            {[-5, -3, -1.6, -.6, .6, 1.6, 3, 5].map((dx) => (
              <path key={dx} d={`M${50 + dx * 4} 64L${50 + dx * 26} 100`} opacity=".7" />
            ))}
          </g>
          <path d="M0 64H100" stroke="#5FD3E8" strokeWidth=".8" />
          <g fill="#F3EFEF">
            <circle cx="12" cy="14" r=".7" />
            <circle cx="86" cy="10" r=".9" />
            <circle cx="72" cy="24" r=".5" />
            <circle cx="22" cy="30" r=".5" />
          </g>
          {vignette}
        </g>
      )
    case 'scene-duo':
      return (
        <g>
          {sky}
          {bg}
          <RetroSun uid={uid} cy={56} r={27} top="#FFE3A3" bottom="#FFAD76" />
          <Halftone uid={uid} color="#F498C3" opacity={0.5} from={60} />
          <g fill="#F3EFEF" stroke={INK} strokeWidth=".7">
            <path d="M13 18c0-3.4 4.6-3.4 4.6 0 0-3.4 4.6-3.4 4.6 0 0 3.4-4.6 5.6-4.6 6.8 0-1.2-4.6-3.4-4.6-6.8Z" />
            <path d="M79 26c0-2.6 3.6-2.6 3.6 0 0-2.6 3.6-2.6 3.6 0 0 2.6-3.6 4.3-3.6 5.2 0-.9-3.6-2.6-3.6-5.2Z" />
          </g>
          <Palm x={4} y={52} s={0.75} />
          <Palm x={96} y={52} s={0.75} flip />
          {vignette}
        </g>
      )
    case 'scene-legend':
      return (
        <g>
          <defs>
            <radialGradient id={`lg${uid}`} cx=".5" cy=".55" r=".6">
              <stop offset="0" stopColor="#4a3a1c" />
              <stop offset="1" stopColor={INK} />
            </radialGradient>
            <radialGradient id={`vg${uid}`} cx=".5" cy=".45" r=".75">
              <stop offset=".55" stopColor={INK} stopOpacity="0" />
              <stop offset="1" stopColor={INK} stopOpacity=".6" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill={`url(#lg${uid})`} />
          <g fill={c} opacity=".22">
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} d="M50 56L47.5 -20H52.5Z" transform={`rotate(${i * 22.5} 50 56)`} />
            ))}
          </g>
          <circle cx="50" cy="54" r="30" fill={c} opacity=".16" />
          <Halftone uid={uid} color={c} opacity={0.3} from={50} />
          <g fill={c} stroke={INK} strokeWidth=".5">
            <path d="M14 14l1.4 3 3.2.4-2.4 2.2.7 3.2-2.9-1.6-2.9 1.6.7-3.2-2.4-2.2 3.2-.4Z" />
            <path d="M85 20l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.3-2.3 1.3.5-2.5-1.8-1.7 2.5-.3Z" />
            <path d="M80 6l.8 1.6 1.8.2-1.3 1.2.4 1.8-1.7-.9-1.7.9.4-1.8-1.3-1.2 1.8-.2Z" />
          </g>
          <rect width="100" height="100" fill={`url(#vg${uid})`} />
        </g>
      )
    default:
      // dusk, peach, violet, mint, gold
      return (
        <g>
          {sky}
          {bg}
          <RetroSun uid={uid} cy={56} r={25} top={mix('#FFE3A3', c, 0.25)} bottom={mix('#FFAD76', c, 0.35)} />
          <rect y="74" width="100" height="26" fill={INK} opacity=".18" />
          <Halftone uid={uid} opacity={0.28} />
          {vignette}
        </g>
      )
  }
}

// ---------------------------------------------------------------- hair
interface HairShape {
  back?: ReactNode
  front?: ReactNode
  /** light strands drawn on top of the front shape */
  shine?: string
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
    default: // top-jacket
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
function Beard({ id, fill, base }: { id: string; fill: string; base: string }) {
  const stache = (
    <Cel fill={fill} base={base} o={0.9} sw={0.6}>
      <path d="M44 56.4Q47 53.6 50 55.2Q53 53.6 56 56.4Q54 58.6 50 57.2Q46 58.6 44 56.4Z" />
    </Cel>
  )
  switch (id) {
    case 'beard-stubble':
      return (
        <path
          d="M35.2 46C35.6 54 38.4 59 41.2 61.4C44 64 47 65.6 50 65.6S56 64 58.8 61.4C61.6 59 64.4 54 64.8 46C63 53 60 56.8 56 58.4Q50 60.4 44 58.4C40 56.8 37 53 35.2 46Z"
          fill={shadeOf(base)}
          opacity=".42"
        />
      )
    case 'beard-moustache':
      return stache
    case 'beard-goatee':
      return (
        <g>
          {stache}
          <Cel fill={fill} base={base} o={1} sw={0.6}>
            <path d="M46 61Q50 62.8 54 61Q53.6 66 50 67.2Q46.4 66 46 61Z" />
          </Cel>
        </g>
      )
    case 'beard-full':
      return (
        <g>
          <Cel fill={fill} base={base} o={1.8} sw={0.9}>
            <path d="M34.8 46.4C34.8 60 41.2 68.8 50 69S65.2 60 65.2 46.4C63.8 51.6 61.6 54.4 58.6 55.4Q57 60.6 50 60.8Q43 60.6 41.4 55.4C38.4 54.4 36.2 51.6 34.8 46.4Z" />
          </Cel>
          {stache}
        </g>
      )
    default:
      return null
  }
}

// ---------------------------------------------------------------- face: eyes, brows, mouth
type Mouth = 'smirk' | 'smile' | 'flat'

function EyeWhite({ x = 43, lid = 0 }: { x?: number; lid?: number }) {
  return (
    <g>
      <path d={`M${x - 4.4} 45.8Q${x} ${42.2 + lid} ${x + 4.4} 45.6Q${x} 48.6 ${x - 4.4} 45.8Z`} fill="#F7F3F0" />
    </g>
  )
}

function Eyes({ item, skin, brow }: { item: Item; skin: string; brow: string }) {
  const iris = '#3B2A22'
  const pair = (left: ReactNode) => (
    <g>
      {left}
      <g transform="matrix(-1 0 0 1 100 0)">{left}</g>
    </g>
  )
  const brows = (angle = 0, lift = 0) =>
    pair(
      <path
        d={`M38.2 ${41 - lift + angle}Q42.4 ${38.2 - lift} 47.2 ${39.4 - lift - angle}L47 ${41 - lift - angle}Q42.6 ${40.2 - lift} 38.4 ${42.2 - lift + angle}Z`}
        fill={brow}
        stroke={INK}
        strokeWidth=".45"
        strokeLinejoin="round"
      />,
    )
  const lidLine = (y = 0) => <path d={`M38.4 ${45.9 + y}Q43 ${41.8 + y * 0.6} 47.6 ${45.5 + y}`} stroke={INK} strokeWidth="1.35" fill="none" strokeLinecap="round" />
  const lower = <path d="M40 47.4Q43 48.6 46.2 47.2" stroke={shadeOf(skin)} strokeWidth=".7" fill="none" strokeLinecap="round" />
  const glint = (
    <g fill="#fff">
      <circle cx="43.7" cy="44.8" r=".5" />
      <circle cx="57.7" cy="44.8" r=".5" />
    </g>
  )
  switch (item.id) {
    case 'eyes-happy':
      return (
        <g>
          {pair(
            <g>
              <path d="M39.2 46.6Q43 42.4 46.8 46.6" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
              <path d="M39.4 48.8Q43 50 46.6 48.6" stroke={shadeOf(skin)} strokeWidth=".7" fill="none" strokeLinecap="round" />
            </g>,
          )}
          {brows(0, 1)}
        </g>
      )
    case 'eyes-chill':
      return (
        <g>
          {pair(
            <g>
              <EyeWhite />
              <circle cx="43.3" cy="46" r="1.75" fill={iris} />
              <circle cx="43.3" cy="46" r=".8" fill={INK} />
              <path d="M38 46Q43 44.2 48 46V41.6H38Z" fill={skin} />
              <path d="M38.4 45.9Q43 44.4 47.6 45.8" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
              {lower}
            </g>,
          )}
          {brows(0.6, -0.4)}
        </g>
      )
    case 'eyes-focus':
      return (
        <g>
          {pair(
            <g>
              <EyeWhite lid={1.4} />
              <circle cx="43.6" cy="45.8" r="1.7" fill={iris} />
              <circle cx="43.6" cy="45.8" r=".8" fill={INK} />
              {lidLine(0.3)}
              {lower}
            </g>,
          )}
          {glint}
          {brows(-1.6, -0.6)}
        </g>
      )
    case 'eyes-star': {
      const c = item.c ?? '#F2CE83'
      return (
        <g>
          {pair(
            <g>
              <EyeWhite />
              <circle cx="43" cy="45.6" r="3" fill={c} opacity=".35" />
              <path d="M43 43.2l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3Z" fill={c} stroke={INK} strokeWidth=".45" />
              {lidLine()}
              {lower}
            </g>,
          )}
          {brows(0, 0.8)}
        </g>
      )
    }
    case 'eyes-neon': {
      const c = item.c ?? '#F498C3'
      return (
        <g>
          {pair(
            <g>
              <circle cx="43" cy="45.6" r="5.2" fill={c} opacity=".22" />
              <EyeWhite />
              <circle cx="43.2" cy="45.6" r="1.9" fill={c} />
              <circle cx="43.2" cy="45.6" r=".75" fill="#fff" />
              {lidLine()}
            </g>,
          )}
          {brows(0.4, 0)}
        </g>
      )
    }
    default:
      return (
        <g>
          {pair(
            <g>
              <EyeWhite />
              <circle cx="43.2" cy="45.6" r="1.8" fill={iris} />
              <circle cx="43.2" cy="45.6" r=".85" fill={INK} />
              {lidLine()}
              {lower}
            </g>,
          )}
          {glint}
          {brows()}
        </g>
      )
  }
}

const MOUTH: Record<string, Mouth> = { 'eyes-happy': 'smile', 'eyes-star': 'smile', 'eyes-focus': 'flat' }

function Mouth({ kind, skin }: { kind: Mouth; skin: string }) {
  const lipShade = <path d="M47.4 61.2Q50 62.2 52.6 61.2" stroke={shadeOf(skin)} strokeWidth=".9" fill="none" strokeLinecap="round" />
  if (kind === 'smile')
    return (
      <g>
        <path d="M44.8 57.8Q50 59 55.2 57.6Q53.8 62.6 50 62.6Q46.2 62.6 44.8 57.8Z" fill="#5A2433" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
        <path d="M45.6 58.2Q50 59.2 54.4 58.1L54 59.4Q50 60.2 46 59.4Z" fill="#F7F3F0" />
        <path d="M47.4 61.4Q50 60.4 52.6 61.4Q50 62.4 47.4 61.4Z" fill="#E0707E" />
      </g>
    )
  if (kind === 'flat')
    return (
      <g>
        <path d="M46 58.8Q50 59.4 54 58.6" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        {lipShade}
      </g>
    )
  return (
    <g>
      <path d="M45.6 58.6Q49.4 60.4 54.8 57.6" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M54.4 57.2l.8.9" stroke={INK} strokeWidth=".8" strokeLinecap="round" />
      {lipShade}
    </g>
  )
}

// ---------------------------------------------------------------- head items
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
export function AvatarArt({ config, className, view = 'full' }: { config: AvatarConfig | unknown; className?: string; view?: 'full' | 'face' }) {
  const uid = useSvgId()
  const a = normalizeAvatar(config)
  const skin = it(a.skin).c ?? '#D49E79'
  const skinShade = shadeOf(skin)
  const hc = it(a.hairColor)
  const hairBase = hc.c ?? '#1B1922'
  const hairFill = hc.c2 ? `url(#hc${uid})` : hairBase
  const hair = HAIR[a.hair] ?? {}
  const brow = a.hair === 'hair-none' ? mix(skin, INK, 0.55) : mix(hairBase, INK, 0.3)
  const rim = RIM[a.scene] ?? '#F498C3'
  const shine = hair.shine && (
    <path d={hair.shine} stroke={lightOf(hairBase)} strokeWidth="1.1" fill="none" strokeLinecap="round" opacity=".75" />
  )
  return (
    <Light.Provider value={{ rim }}>
      <svg viewBox={view === 'face' ? '20 6 60 60' : '0 0 100 100'} className={className} role="img" aria-label="Charakter">
        <defs>
          {hc.c2 && (
            <linearGradient id={`hc${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={hc.c} />
              <stop offset="1" stopColor={hc.c2} />
            </linearGradient>
          )}
          <mask id={`head${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
            <path d={HEAD} fill="#fff" />
          </mask>
        </defs>
        <Scene item={it(a.scene)} uid={uid} />

        {hair.back && (
          <Cel fill={hairFill} base={hairBase} o={2.6}>
            {hair.back}
          </Cel>
        )}

        {/* neck, with the jaw's shadow */}
        <Cel fill={skin} o={2}>
          <path d={NECK} />
        </Cel>
        <path d="M43.2 56Q50 68 56.8 56V64Q50 71 43.2 64Z" fill={skinShade} opacity=".85" />

        <Top item={it(a.top)} skin={skin} />
        <Neck item={it(a.neck)} />

        {/* head */}
        <Cel fill={skin} o={1.6}>
          <path d={EAR_L} />
          <path d={EAR_R} />
        </Cel>
        <path d="M33.4 45.4Q32 47 33.6 49.2M66.6 45.4Q68 47 66.4 49.2" stroke={skinShade} strokeWidth=".8" fill="none" strokeLinecap="round" />
        <Cel fill={skin} o={2.6}>
          <path d={HEAD} />
        </Cel>
        {hair.shaved && <path d="M34.8 41C34.4 27.6 41.6 21.6 50 21.6S65.6 27.6 65.2 41C63 33.6 58 30 50 30S37 33.6 34.8 41Z" fill={hairBase} opacity=".32" />}
        {/* the hair casts a shadow onto the forehead */}
        {hair.front && (
          <g mask={`url(#head${uid})`}>
            <g fill={skinShade} transform="translate(1.4 2)">
              {hair.front}
            </g>
          </g>
        )}
        <g fill="#F07A8A" opacity=".16">
          <ellipse cx="39" cy="52.6" rx="3.2" ry="1.7" />
          <ellipse cx="61" cy="52.6" rx="3.2" ry="1.7" />
        </g>
        <Beard id={a.beard} fill={hairFill} base={hairBase} />
        {/* nose */}
        <path d="M50.8 46.8C50.8 49.6 53 51.4 52.2 53.2Q51 54.4 48.8 53.6" stroke={skinShade} strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M51.6 50.6Q53 52.4 52.4 53.4L51 53.8Z" fill={skinShade} opacity=".6" />
        <Eyes item={it(a.eyes)} skin={skin} brow={brow} />
        <Mouth kind={MOUTH[a.eyes] ?? 'smirk'} skin={skin} />

        {hair.front && (
          <Cel fill={hairFill} base={hairBase} o={1.8}>
            {hair.front}
          </Cel>
        )}
        {shine}
        <Head item={it(a.head)} />
        <Face item={it(a.face)} />
      </svg>
    </Light.Provider>
  )
}

export function Avatar({ profile, size = 48, ring, className = '' }: { profile: Pick<Profile, 'avatar' | 'avatarUrl' | 'playerName'>; size?: number; ring?: string; className?: string }) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full bg-asphalt ${className}`}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}, 0 0 18px ${ring}55` : undefined }}
    >
      {profile.avatarUrl ? (
        <img src={profile.avatarUrl} alt={profile.playerName} className="h-full w-full object-cover" draggable={false} />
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
      <svg className="absolute inset-0 -rotate-90" width={size + 12} height={size + 12}>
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
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)', filter: 'drop-shadow(0 0 4px rgb(242 206 131 / .6))' }}
        />
      </svg>
      <div className="absolute" style={{ inset: 6 }}>
        <Avatar profile={profile} size={size} />
      </div>
      <div className="display absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-md bg-gold px-1.5 py-0.5 text-[11px] text-midnight">{level}</div>
    </div>
  )
}
