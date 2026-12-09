import { useId } from 'react'
import type { Profile } from '../lib/types'
import { ITEM, normalizeAvatar, type AvatarConfig, type Item } from '../game/wardrobe'

/*
 * The character portrait – one 100×100 SVG, layered:
 * scene → hair (back) → neck/body/top → neck item → head → beard → eyes/brows/mouth → hair (front) → head item → glasses
 */

const INK = '#13121A'
const it = (id: string): Item => ITEM[id] ?? { id, slot: 'skin', name: '', price: 0, rarity: 'basic' }

function Scene({ item, uid }: { item: Item; uid: string }) {
  const g = `url(#sc${uid})`
  const grad = (
    <defs>
      <linearGradient id={`sc${uid}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={item.c} />
        <stop offset="1" stopColor={item.c2} />
      </linearGradient>
    </defs>
  )
  const stripes = (
    <g opacity=".22" fill={INK}>
      <rect y="62" width="100" height="2" />
      <rect y="68" width="100" height="3" />
      <rect y="75" width="100" height="4" />
    </g>
  )
  switch (item.id) {
    case 'scene-palms':
      return (
        <g>
          {grad}
          <rect width="100" height="100" fill={g} />
          <circle cx="50" cy="60" r="26" fill="#F2CE83" opacity=".85" />
          {stripes}
          <g fill={INK} opacity=".75">
            <path d="M6 100L10 52L12 52L10 100Z" />
            <path d="M11 52C2 46-4 48-6 52C2 48 6 50 11 54C6 44 0 42-4 42C4 40 9 44 12 51C12 42 18 38 24 38C18 42 15 46 13 52C20 46 26 47 30 50C24 49 18 50 13 54Z" />
            <path d="M92 100L89 58L91 58L94 100Z" />
            <path d="M90 58C98 52 104 54 106 58C98 54 94 56 90 60C95 50 100 48 104 48C96 46 91 50 89 57C89 48 83 44 77 44C83 48 86 52 88 58C81 52 75 53 71 56C77 55 83 56 88 60Z" />
          </g>
        </g>
      )
    case 'scene-skyline':
      return (
        <g>
          {grad}
          <rect width="100" height="100" fill={g} />
          <g fill={INK} opacity=".7">
            <path d="M0 100V62H8V54H15V66H22V46H30V60H36V70H64V52H70V40H78V56H86V48H93V64H100V100Z" />
          </g>
          <g fill="#F2CE83" opacity=".8">
            {[[3, 66], [10, 58], [25, 50], [25, 56], [72, 44], [72, 50], [80, 60], [88, 52], [95, 68]].map(([x, y]) => (
              <rect key={`${x}-${y}`} x={x} y={y} width="2" height="2" />
            ))}
          </g>
        </g>
      )
    case 'scene-grid':
      return (
        <g>
          {grad}
          <rect width="100" height="100" fill={g} />
          <ellipse cx="50" cy="58" rx="60" ry="10" fill={item.c2} opacity=".35" />
          <g stroke="#F498C3" strokeWidth=".7" opacity=".65">
            {[60, 64, 69, 75, 83, 93].map((y) => (
              <path key={y} d={`M0 ${y}H100`} />
            ))}
            {[-60, -36, -12, 12, 36, 60].map((dx) => (
              <path key={dx} d={`M50 58L${50 + dx * 2.2} 100`} />
            ))}
          </g>
          <g fill="#F3EFEF" opacity=".7">
            <circle cx="12" cy="14" r=".8" />
            <circle cx="84" cy="10" r="1" />
            <circle cx="70" cy="26" r=".6" />
            <circle cx="24" cy="30" r=".6" />
          </g>
        </g>
      )
    case 'scene-duo':
      return (
        <g>
          {grad}
          <rect width="100" height="100" fill={g} />
          <circle cx="50" cy="64" r="30" fill="#FFAD76" opacity=".7" />
          {stripes}
          <g fill="#F3EFEF" opacity=".85">
            <path d="M14 20c0-3 4-3 4 0 0-3 4-3 4 0 0 3-4 5-4 6-0-1-4-3-4-6Z" />
            <path d="M80 28c0-2.4 3.2-2.4 3.2 0 0-2.4 3.2-2.4 3.2 0 0 2.4-3.2 4-3.2 4.8 0-.8-3.2-2.4-3.2-4.8Z" />
          </g>
        </g>
      )
    case 'scene-legend':
      return (
        <g>
          <rect width="100" height="100" fill={INK} />
          <g fill={item.c} opacity=".18">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M50 60L46 -10H54Z" transform={`rotate(${i * 30} 50 60)`} />
            ))}
          </g>
          <circle cx="50" cy="60" r="30" fill={item.c} opacity=".2" />
          <g fill={item.c}>
            <path d="M14 16l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3Z" />
            <path d="M84 22l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3Z" />
          </g>
        </g>
      )
    default:
      return (
        <g>
          {grad}
          <rect width="100" height="100" fill={g} />
          {stripes}
        </g>
      )
  }
}

function HairBack({ id, fill }: { id: string; fill: string }) {
  switch (id) {
    case 'hair-curls':
      return <ellipse cx="50" cy="37" rx="25" ry="22" fill={fill} />
    case 'hair-long':
      return <path d="M30 42C28 17 72 17 70 42L73 80H27Z" fill={fill} />
    case 'hair-bun':
      return <circle cx="50" cy="19" r="8.5" fill={fill} />
    case 'hair-afro':
      return <circle cx="50" cy="35" r="28" fill={fill} />
    case 'hair-ponytail':
      return <path d="M64 30C78 32 80 52 74 70C72 60 70 48 62 40Z" fill={fill} />
    case 'hair-spacebuns':
      return (
        <g fill={fill}>
          <circle cx="33" cy="22" r="8.5" />
          <circle cx="67" cy="22" r="8.5" />
        </g>
      )
    case 'hair-wolf':
      return <path d="M29 44C26 16 74 16 71 44L74 66L68 62L66 70L60 64H40L34 70L32 62L26 66Z" fill={fill} />
    default:
      return null
  }
}

function HairFront({ id, fill }: { id: string; fill: string }) {
  switch (id) {
    case 'hair-buzz':
      return <path d="M33 40C32 23 68 23 67 40C62 32 38 32 33 40Z" fill={fill} />
    case 'hair-side':
    case 'hair-long':
    case 'hair-bun':
    case 'hair-ponytail':
      return <path d="M32 43C29 21 71 19 68 42C66 34 60 30 52 31C46 33 38 35 32 43Z" fill={fill} />
    case 'hair-curls':
    case 'hair-afro':
      return (
        <g fill={fill}>
          <circle cx="38" cy="31" r="6" />
          <circle cx="46" cy="27" r="6.5" />
          <circle cx="55" cy="27" r="6.5" />
          <circle cx="63" cy="31" r="6" />
        </g>
      )
    case 'hair-mohawk':
      return <path d="M45.5 33C45 22 47 16 50 11C53 16 55 22 54.5 33Z" fill={fill} />
    case 'hair-undercut':
      return (
        <g fill={fill}>
          <path d="M34 37C33 19 69 17 68 34C60 26 46 25 34 37Z" />
          <path d="M33.5 40C33 36 34 34 35 33M66.5 40C67 36 66 34 65 33" stroke={fill} strokeWidth="1.4" opacity=".45" fill="none" />
        </g>
      )
    case 'hair-flattop':
      return <path d="M33 39V21Q33 18 36 18H64Q67 18 67 21V39C62 31 38 31 33 39Z" fill={fill} />
    case 'hair-spacebuns':
      return <path d="M32 42C30 22 70 22 68 42C64 34 58 31 50 32C42 31 36 34 32 42Z" fill={fill} />
    case 'hair-wolf':
      return <path d="M31 44C28 20 72 20 69 44L66 37L63 41L60 34L56 39L52 33L48 39L44 34L40 40L37 36L34 42Z" fill={fill} />
    case 'hair-pompadour':
      return <path d="M32 41C30 22 44 10 66 14C74 16 74 24 70 28C70 34 68 37 67 40C62 31 50 29 32 41Z" fill={fill} />
    default:
      return null
  }
}

function Top({ item, skin }: { item: Item; skin: string }) {
  const body = 'M10 101C12 82 29 72 50 72C71 72 88 82 90 101Z'
  const { c = '#2f2c3d', c2 = '#F498C3' } = item
  switch (item.id) {
    case 'top-hoodie':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M33 75Q50 90 67 75" stroke={c2} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M45 84v9M55 84v9" stroke="#F3EFEF" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )
    case 'top-tank':
      return (
        <g>
          <path d={body} fill={skin} />
          <path d="M33 101C34 88 36 80 39 76Q50 84 61 76C64 80 66 88 67 101Z" fill={c} />
        </g>
      )
    case 'top-shirt':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M42 72L50 82L58 72" fill={skin} />
          <path d="M41 71L50 82L44 87ZM59 71L50 82L56 87Z" fill="#F3EFEF" />
          <circle cx="32" cy="91" r="2.2" fill={c2} />
          <circle cx="70" cy="86" r="2.2" fill={c2} />
          <circle cx="62" cy="96" r="2" fill={c2} />
        </g>
      )
    case 'top-tee':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M42 72.5Q50 80 58 72.5" fill={skin} />
          <circle cx="50" cy="90" r="6" fill={c2} />
          <path d="M43.5 90h13M44.5 92.5h11M46 95h8" stroke={c} strokeWidth="1.1" />
        </g>
      )
    case 'top-bomber':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M37 74Q50 84 63 74" stroke={c2} strokeWidth="4" fill="none" />
          <path d="M50 80V101" stroke="#C8C2D4" strokeWidth="1.2" />
          <rect x="24" y="88" width="8" height="5" rx="1" fill={c2} opacity=".9" />
        </g>
      )
    case 'top-track':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M28 78L18 101M72 78L82 101" stroke={c2} strokeWidth="3" />
          <path d="M41 72L50 78L59 72L57 76L50 81L43 76Z" fill={c2} />
          <path d="M50 81V101" stroke="#F3EFEF" strokeWidth="1.3" />
        </g>
      )
    case 'top-hawaii':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M42 72L50 84L58 72" fill={skin} />
          <path d="M41 71L50 84L43 89ZM59 71L50 84L57 89Z" fill="#F3EFEF" />
          <g fill={c2} opacity=".7">
            <path d="M24 86q4-5 8 0q-4-2-8 0Z" />
            <path d="M66 90q4-5 8 0q-4-2-8 0Z" />
            <path d="M58 97q3-4 6 0q-3-1.6-6 0Z" />
            <path d="M33 96q3-4 6 0q-3-1.6-6 0Z" />
          </g>
        </g>
      )
    case 'top-leather':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M44 73L50 90L56 73Z" fill="#F3EFEF" />
          <path d="M43 72L34 84L42 88L48 78ZM57 72L66 84L58 88L52 78Z" fill={c2} />
          <path d="M56 82L62 101" stroke="#C8C2D4" strokeWidth="1.1" />
        </g>
      )
    case 'top-suit':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M43 72.5L50 98L57 72.5Z" fill="#F3EFEF" />
          <path d="M48.6 77L50 76L51.4 77L50.8 90L50 92L49.2 90Z" fill={c2} />
          <path d="M43 72L37 86L47 94ZM57 72L63 86L53 94Z" fill="#1E1A30" />
          <path d="M62 85l5-1.4 .6 3-5 .4Z" fill={c2} />
        </g>
      )
    case 'top-racer':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M14 92Q50 80 86 92L88 96Q50 85 12 96Z" fill={c2} />
          <path d="M30 76L26 88M70 76L74 88" stroke={c2} strokeWidth="2.4" />
          <path d="M44 73Q50 78 56 73" stroke="#F3EFEF" strokeWidth="2" fill="none" />
        </g>
      )
    case 'top-gold':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M43 72.5L50 98L57 72.5Z" fill={INK} />
          <path d="M43 72L36 87L47 94ZM57 72L64 87L53 94Z" fill={c2} />
          <circle cx="50" cy="92" r="1.2" fill={c} />
          <path d="M20 88l2-1 1 2-2 1Z" fill="#F3EFEF" opacity=".7" />
        </g>
      )
    case 'top-crew':
    case 'top-mvp':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M40 73Q50 81 60 73" stroke={c2} strokeWidth="3" fill="none" />
          <path d="M22 80L16 101M78 80L84 101" stroke={c2} strokeWidth="2" opacity=".8" />
          {item.id === 'top-mvp' ? (
            <path d="M50 83l2.4 5 5.4.6-4 3.7 1.1 5.4-4.9-2.7-4.9 2.7 1.1-5.4-4-3.7 5.4-.6Z" fill={c2} />
          ) : (
            <text x="50" y="96" textAnchor="middle" fontSize="12" fontWeight="900" fill={c2} fontFamily="Anton, Impact, sans-serif">
              SQ
            </text>
          )}
        </g>
      )
    default: // top-jacket
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M43 73L50 100L57 73" fill={INK} />
          <path d="M43 73L36 88L47 93ZM57 73L64 88L53 93Z" fill={c2} opacity=".9" />
        </g>
      )
  }
}

function Neck({ item }: { item: Item }) {
  const c = item.c ?? '#F2CE83'
  switch (item.id) {
    case 'neck-chain':
      return <path d="M40 73Q50 82 60 73" stroke={c} strokeWidth="2" fill="none" strokeDasharray="1.5 1.2" />
    case 'neck-scarf':
      return (
        <g fill={c}>
          <path d="M37 70Q50 80 63 70L65 76Q50 86 35 76Z" />
          <path d="M56 77L60 95L54 96L52 79Z" opacity=".9" />
        </g>
      )
    case 'neck-palm':
      return (
        <g>
          <path d="M41 73Q50 84 59 73" stroke={c} strokeWidth=".9" fill="none" />
          <path d="M50 81.5V87M50 82q-3-1.5-4.5.5M50 82q3-1.5 4.5.5M50 82.5q-2 .5-2.6 2.6M50 82.5q2 .5 2.6 2.6" stroke={c} strokeWidth="1.1" fill="none" strokeLinecap="round" />
        </g>
      )
    case 'neck-gold':
      return (
        <g fill={c} stroke="#C9962F" strokeWidth=".5">
          {Array.from({ length: 11 }, (_, i) => {
            const t = i / 10
            const x = 38 + 24 * t
            const y = 73 + Math.sin(t * Math.PI) * 10
            return <circle key={i} cx={x} cy={y} r="1.9" />
          })}
          <rect x="47" y="83" width="6" height="6" rx="1.2" />
        </g>
      )
    default:
      return null
  }
}

function Beard({ id, fill }: { id: string; fill: string }) {
  const stache = <path d="M44 52.6Q47 50.4 50 52Q53 50.4 56 52.6Q53 54.6 50 53.4Q47 54.6 44 52.6Z" fill={fill} />
  switch (id) {
    case 'beard-stubble':
      return <path d="M34 48Q35 64 50 64.6Q65 64 66 48Q63 60 50 61Q37 60 34 48Z" fill={fill} opacity=".3" />
    case 'beard-moustache':
      return stache
    case 'beard-goatee':
      return (
        <g>
          {stache}
          <path d="M45.5 58Q50 66 54.5 58Q52.5 61.8 50 61.8Q47.5 61.8 45.5 58Z" fill={fill} />
        </g>
      )
    case 'beard-full':
      return (
        <g>
          <path d="M33.4 45Q33 65 50 66Q67 65 66.6 45Q64.5 57 57 57.4Q50 60.5 43 57.4Q35.5 57 33.4 45Z" fill={fill} />
          {stache}
        </g>
      )
    default:
      return null
  }
}

function Eyes({ item }: { item: Item }) {
  switch (item.id) {
    case 'eyes-happy':
      return (
        <g stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round">
          <path d="M40.5 46.5q2.5-3.4 5 0M54.5 46.5q2.5-3.4 5 0" />
          <path d="M39.5 40.6l6-.6M60.5 40.6l-6-.6" opacity=".7" strokeWidth="1.5" />
        </g>
      )
    case 'eyes-chill':
      return (
        <g>
          <g fill={INK}>
            <ellipse cx="43" cy="46.3" rx="2.1" ry="1.5" />
            <ellipse cx="57" cy="46.3" rx="2.1" ry="1.5" />
          </g>
          <path d="M40.3 45h5.4M54.3 45h5.4" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M39.5 40.5l6-.4M60.5 40.5l-6-.4" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
        </g>
      )
    case 'eyes-focus':
      return (
        <g>
          <g fill={INK}>
            <ellipse cx="43" cy="45.8" rx="1.6" ry="2" />
            <ellipse cx="57" cy="45.8" rx="1.6" ry="2" />
          </g>
          <path d="M39 39.2l7 2M61 39.2l-7 2" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )
    case 'eyes-star':
      return (
        <g>
          <g fill={item.c}>
            {[43, 57].map((x) => (
              <path key={x} d={`M${x} 42.3l1.1 2.4 2.4.4-1.8 1.6.5 2.5-2.2-1.2-2.2 1.2.5-2.5-1.8-1.6 2.4-.4Z`} stroke={INK} strokeWidth=".5" />
            ))}
          </g>
          <path d="M39.5 40.2l6-1M60.5 40.2l-6-1" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
        </g>
      )
    case 'eyes-neon':
      return (
        <g>
          <g fill={item.c}>
            <ellipse cx="43" cy="45.5" rx="4.2" ry="4.4" opacity=".3" />
            <ellipse cx="57" cy="45.5" rx="4.2" ry="4.4" opacity=".3" />
            <ellipse cx="43" cy="45.5" rx="2.2" ry="2.6" />
            <ellipse cx="57" cy="45.5" rx="2.2" ry="2.6" />
          </g>
          <circle cx="43.7" cy="44.6" r=".7" fill="#fff" />
          <circle cx="57.7" cy="44.6" r=".7" fill="#fff" />
          <path d="M39.5 40.2l6-1M60.5 40.2l-6-1" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
        </g>
      )
    default:
      return (
        <g>
          <g fill={INK}>
            <ellipse cx="43" cy="45.5" rx="2" ry="2.5" />
            <ellipse cx="57" cy="45.5" rx="2" ry="2.5" />
          </g>
          <path d="M39.5 40.2l6-1M60.5 40.2l-6-1" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
        </g>
      )
  }
}

function Head({ item }: { item: Item }) {
  const { c = '#A18AFF', c2 = '#7d68d9' } = item
  switch (item.id) {
    case 'head-cap':
      return (
        <g>
          <path d="M31.5 37C31.5 19 68.5 19 68.5 37Z" fill={c} />
          <path d="M31 36H76Q73 41 64 41H31Z" fill={c2} />
          <circle cx="50" cy="22" r="1.8" fill="#F498C3" />
        </g>
      )
    case 'head-phones':
      return (
        <g>
          <path d="M30.5 46C30 20 70 20 69.5 46" stroke={INK} strokeWidth="3.6" fill="none" />
          <rect x="26.5" y="40" width="8" height="13" rx="3.5" fill={c} />
          <rect x="65.5" y="40" width="8" height="13" rx="3.5" fill={c} />
        </g>
      )
    case 'head-beanie':
      return (
        <g fill={c}>
          <path d="M32 37C31 17 69 17 68 37Z" />
          <rect x="30.5" y="32" width="39" height="7" rx="3" fill="#E08F57" />
          <circle cx="50" cy="16" r="4" />
        </g>
      )
    case 'head-bandana':
      return (
        <g fill={c}>
          <path d="M32 35Q50 26 68 35L68.5 39.5Q50 30.5 31.5 39.5Z" />
          <path d="M67 36L76 33L74 38L78 42L69 40Z" />
          <g fill="#F3EFEF" opacity=".8">
            <circle cx="40" cy="34" r=".8" />
            <circle cx="50" cy="31.5" r=".8" />
            <circle cx="60" cy="34" r=".8" />
          </g>
        </g>
      )
    case 'head-bucket':
      return (
        <g fill={c}>
          <path d="M33 34Q33 17 50 17Q67 17 67 34Z" />
          <path d="M24 35Q50 27 76 35Q74 40 50 38.5Q26 40 24 35Z" fill="#5FB592" />
        </g>
      )
    case 'head-visor':
      return (
        <g>
          <rect x="30" y="39.5" width="40" height="10" rx="5" fill={c} opacity=".55" />
          <rect x="30" y="39.5" width="40" height="10" rx="5" fill="none" stroke={c} strokeWidth="1.2" />
          <path d="M34 42h14" stroke="#fff" strokeWidth="1" opacity=".7" strokeLinecap="round" />
        </g>
      )
    case 'head-crown':
      return (
        <g>
          <path d="M36 27L37.5 12L44 19.5L50 8.5L56 19.5L62.5 12L64 27Z" fill={c} stroke="#C9962F" strokeWidth=".8" />
          <circle cx="50" cy="22" r="2" fill="#F498C3" />
          <circle cx="42" cy="23.5" r="1.4" fill="#A18AFF" />
          <circle cx="58" cy="23.5" r="1.4" fill="#80D5AF" />
        </g>
      )
    default:
      return null
  }
}

function Face({ item }: { item: Item }) {
  const c = item.c ?? '#F2CE83'
  switch (item.id) {
    case 'face-shades':
      return (
        <g>
          <path d="M35.5 41h12v5.6a3.4 3.4 0 0 1-3.4 3.4h-5.2a3.4 3.4 0 0 1-3.4-3.4ZM52.5 41h12v5.6a3.4 3.4 0 0 1-3.4 3.4h-5.2a3.4 3.4 0 0 1-3.4-3.4Z" fill={INK} />
          <path d="M37 42.5h9M54 42.5h9" stroke="#F498C3" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M47.5 43h5" stroke={INK} strokeWidth="1.6" />
        </g>
      )
    case 'face-round':
      return (
        <g stroke={c} strokeWidth="1.3" fill="#F3EFEF" fillOpacity=".12">
          <circle cx="43" cy="45.5" r="5.2" />
          <circle cx="57" cy="45.5" r="5.2" />
          <path d="M48.2 45h3.6" fill="none" />
        </g>
      )
    case 'face-heart':
      return (
        <g fill={c} stroke={INK} strokeWidth=".6">
          {[43, 57].map((x) => (
            <path key={x} d={`M${x} 50.5C${x - 7} 45.5 ${x - 6} 39.5 ${x - 2.8} 40.2C${x - 1.2} 40.5 ${x} 42 ${x} 42.6C${x} 42 ${x + 1.2} 40.5 ${x + 2.8} 40.2C${x + 6} 39.5 ${x + 7} 45.5 ${x} 50.5Z`} />
          ))}
          <path d="M48.5 44h3" stroke={INK} strokeWidth="1.2" />
        </g>
      )
    case 'face-aviator':
      return (
        <g>
          <g fill={INK} fillOpacity=".78" stroke={c} strokeWidth="1">
            <path d="M35.5 41.5h11c0 5-1.5 8.5-5.5 8.5s-5.5-4-5.5-8.5Z" />
            <path d="M53.5 41.5h11c0 4.5-1.5 8.5-5.5 8.5s-5.5-3.5-5.5-8.5Z" />
          </g>
          <path d="M46.5 42.2Q50 40.8 53.5 42.2" stroke={c} strokeWidth="1" fill="none" />
          <path d="M37.5 43.5l3-1M55.5 43.5l3-1" stroke="#fff" strokeWidth=".8" opacity=".6" />
        </g>
      )
    case 'face-led':
      return (
        <g>
          <rect x="34" y="41" width="32" height="8.5" rx="2.5" fill={INK} />
          <g fill={c}>
            {Array.from({ length: 7 }, (_, i) => (
              <rect key={i} x={36.5 + i * 4} y="43.5" width="2.4" height="3.5" rx=".6" opacity={i % 2 ? 0.55 : 1} />
            ))}
          </g>
        </g>
      )
    default:
      return null
  }
}

/** view 'face' crops to the head – for thumbnails of hair, eyes, glasses … */
export function AvatarArt({ config, className, view = 'full' }: { config: AvatarConfig | unknown; className?: string; view?: 'full' | 'face' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const a = normalizeAvatar(config)
  const skin = it(a.skin).c ?? '#D49E79'
  const hc = it(a.hairColor)
  const hairFill = hc.c2 ? `url(#hc${uid})` : (hc.c ?? '#1B1922')
  return (
    <svg viewBox={view === 'face' ? '20 8 60 60' : '0 0 100 100'} className={className} role="img" aria-label="Charakter">
      {hc.c2 && (
        <defs>
          <linearGradient id={`hc${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={hc.c} />
            <stop offset="1" stopColor={hc.c2} />
          </linearGradient>
        </defs>
      )}
      <Scene item={it(a.scene)} uid={uid} />
      <HairBack id={a.hair} fill={hairFill} />
      <rect x="44" y="56" width="12" height="20" rx="4" fill={skin} />
      <rect x="44" y="60" width="12" height="5" fill={INK} opacity=".12" />
      <Top item={it(a.top)} skin={skin} />
      <Neck item={it(a.neck)} />
      <ellipse cx="50" cy="44" rx="17" ry="20" fill={skin} />
      <ellipse cx="33.5" cy="46" rx="2.5" ry="4" fill={skin} />
      <ellipse cx="66.5" cy="46" rx="2.5" ry="4" fill={skin} />
      <Beard id={a.beard} fill={hairFill} />
      <Eyes item={it(a.eyes)} />
      <path d="M50 48.5v3.2l-1.6.6" stroke={INK} strokeWidth="1" strokeLinecap="round" fill="none" opacity=".35" />
      <path d="M45.5 55.5Q50 58.8 54.5 55.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <HairFront id={a.hair} fill={hairFill} />
      <Head item={it(a.head)} />
      <Face item={it(a.face)} />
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
