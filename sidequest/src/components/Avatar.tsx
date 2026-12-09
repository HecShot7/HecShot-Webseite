import { useId } from 'react'
import type { AvatarConfig, Profile } from '../lib/types'

export const SKIN = ['#F7D9C4', '#EBC1A0', '#D49E79', '#B67C55', '#8D5A3B', '#5E3B27']
export const HAIR_COLORS = ['#1B1922', '#5A3A24', '#E3BC77', '#F498C3', '#A18AFF', '#E9E6EF']
export const BGS: [string, string][] = [
  ['#F498C3', '#A18AFF'],
  ['#FFAD76', '#F498C3'],
  ['#A18AFF', '#2b2547'],
  ['#80D5AF', '#A18AFF'],
  ['#F2CE83', '#FFAD76'],
  ['#3a3650', '#252330'],
]
export const OUTFITS = [
  { name: 'Jacke', color: '#2f2c3d', accent: '#F498C3' },
  { name: 'Hoodie', color: '#A18AFF', accent: '#13121A' },
  { name: 'Tank', color: '#80D5AF', accent: '#13121A' },
  { name: 'Hemd', color: '#FFAD76', accent: '#F498C3' },
]
export const HAIR_NAMES = ['Buzz', 'Seitenscheitel', 'Locken', 'Lang', 'Dutt', 'Iro', 'Glatze']
export const ACCESSORIES = ['Nichts', 'Sonnenbrille', 'Cap', 'Kopfhörer', 'Kette']

function HairBack({ style, color }: { style: number; color: string }) {
  switch (style) {
    case 2:
      return <ellipse cx="50" cy="37" rx="25" ry="22" fill={color} />
    case 3:
      return <path d="M30 42C28 17 72 17 70 42L73 80H27Z" fill={color} />
    case 4:
      return <circle cx="50" cy="19" r="8.5" fill={color} />
    default:
      return null
  }
}

function HairFront({ style, color }: { style: number; color: string }) {
  switch (style) {
    case 0:
      return <path d="M33 40C32 23 68 23 67 40C62 32 38 32 33 40Z" fill={color} />
    case 1:
    case 3:
    case 4:
      return <path d="M32 43C29 21 71 19 68 42C66 34 60 30 52 31C46 33 38 35 32 43Z" fill={color} />
    case 2:
      return (
        <g fill={color}>
          <circle cx="38" cy="31" r="6" />
          <circle cx="46" cy="27" r="6.5" />
          <circle cx="55" cy="27" r="6.5" />
          <circle cx="63" cy="31" r="6" />
        </g>
      )
    case 5:
      return <path d="M45.5 33C45 22 47 16 50 11C53 16 55 22 54.5 33Z" fill={color} />
    default:
      return null
  }
}

function Outfit({ kind, skin }: { kind: number; skin: string }) {
  const o = OUTFITS[kind % OUTFITS.length]
  const body = 'M10 101C12 82 29 72 50 72C71 72 88 82 90 101Z'
  switch (kind % OUTFITS.length) {
    case 1:
      return (
        <g>
          <path d={body} fill={o.color} />
          <path d="M33 75Q50 90 67 75" stroke="#7d68d9" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M45 84v9M55 84v9" stroke="#F3EFEF" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )
    case 2:
      return (
        <g>
          <path d={body} fill={skin} />
          <path d="M33 101C34 88 36 80 39 76Q50 84 61 76C64 80 66 88 67 101Z" fill={o.color} />
        </g>
      )
    case 3:
      return (
        <g>
          <path d={body} fill={o.color} />
          <path d="M42 72L50 82L58 72" fill={skin} />
          <path d="M41 71L50 82L44 87ZM59 71L50 82L56 87Z" fill="#F3EFEF" />
          <circle cx="32" cy="91" r="2.2" fill={o.accent} />
          <circle cx="70" cy="86" r="2.2" fill={o.accent} />
          <circle cx="62" cy="96" r="2" fill={o.accent} />
        </g>
      )
    default:
      return (
        <g>
          <path d={body} fill={o.color} />
          <path d="M43 73L50 100L57 73" fill="#13121A" />
          <path d="M43 73L36 88L47 93ZM57 73L64 88L53 93Z" fill={o.accent} opacity=".9" />
        </g>
      )
  }
}

function Accessory({ kind }: { kind: number }) {
  switch (kind) {
    case 1:
      return (
        <g>
          <path d="M35.5 41h12v5.6a3.4 3.4 0 0 1-3.4 3.4h-5.2a3.4 3.4 0 0 1-3.4-3.4ZM52.5 41h12v5.6a3.4 3.4 0 0 1-3.4 3.4h-5.2a3.4 3.4 0 0 1-3.4-3.4Z" fill="#13121A" />
          <path d="M37 42.5h9M54 42.5h9" stroke="#F498C3" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M47.5 43h5" stroke="#13121A" strokeWidth="1.6" />
        </g>
      )
    case 2:
      return (
        <g>
          <path d="M31.5 37C31.5 19 68.5 19 68.5 37Z" fill="#A18AFF" />
          <path d="M31 36H76Q73 41 64 41H31Z" fill="#7d68d9" />
          <circle cx="50" cy="22" r="1.8" fill="#F498C3" />
        </g>
      )
    case 3:
      return (
        <g>
          <path d="M30.5 46C30 20 70 20 69.5 46" stroke="#13121A" strokeWidth="3.6" fill="none" />
          <rect x="26.5" y="40" width="8" height="13" rx="3.5" fill="#F498C3" />
          <rect x="65.5" y="40" width="8" height="13" rx="3.5" fill="#F498C3" />
        </g>
      )
    case 4:
      return <path d="M40 73Q50 82 60 73" stroke="#F2CE83" strokeWidth="2" fill="none" strokeDasharray="1.5 1.2" />
    default:
      return null
  }
}

export function AvatarArt({ config, className }: { config: AvatarConfig; className?: string }) {
  const id = useId().replace(/:/g, '')
  const skin = SKIN[config.skin % SKIN.length]
  const hair = HAIR_COLORS[config.hairColor % HAIR_COLORS.length]
  const [b1, b2] = BGS[config.bg % BGS.length]
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Charakter">
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={b1} />
          <stop offset="1" stopColor={b2} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg${id})`} />
      <g opacity=".22" fill="#13121A">
        <rect x="0" y="62" width="100" height="2" />
        <rect x="0" y="68" width="100" height="3" />
        <rect x="0" y="75" width="100" height="4" />
      </g>
      <HairBack style={config.hair} color={hair} />
      <rect x="44" y="56" width="12" height="20" rx="4" fill={skin} />
      <rect x="44" y="60" width="12" height="5" fill="#13121A" opacity=".12" />
      <Outfit kind={config.outfit} skin={skin} />
      <ellipse cx="50" cy="44" rx="17" ry="20" fill={skin} />
      <ellipse cx="33.5" cy="46" rx="2.5" ry="4" fill={skin} />
      <ellipse cx="66.5" cy="46" rx="2.5" ry="4" fill={skin} />
      <g fill="#13121A">
        <ellipse cx="43" cy="45.5" rx="2" ry="2.5" />
        <ellipse cx="57" cy="45.5" rx="2" ry="2.5" />
      </g>
      <path d="M39.5 40.2l6-1M60.5 40.2l-6-1" stroke="#13121A" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
      <path d="M50 48.5v3.2l-1.6.6" stroke="#13121A" strokeWidth="1" strokeLinecap="round" fill="none" opacity=".35" />
      <path d="M45.5 55.5Q50 58.8 54.5 55.5" stroke="#13121A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <HairFront style={config.hair} color={hair} />
      <Accessory kind={config.accessory} />
    </svg>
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
