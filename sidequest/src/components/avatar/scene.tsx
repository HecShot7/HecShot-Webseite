import type { Item } from '../../game/wardrobe'
import { INK, mix } from './color'

/* Portrait backdrops. Each scene also names the rim-light colour used on the character. */

// ---------------------------------------------------------------- scenes
export const RIM: Record<string, string> = {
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

export function Scene({ item, uid }: { item: Item; uid: string }) {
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
