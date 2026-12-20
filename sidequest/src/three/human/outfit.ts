/**
 * Which real meshes and textures an avatar wears: skin texture by tone and sex, outfit + shoes
 * for the "top" item (recoloured with the item's colours), hair, hat, brows and lashes.
 */
import { ITEM, type AvatarConfig } from '../../game/wardrobe'

export interface Tint {
  color: string
  /** 0 keeps the texture, 1 fully recoloured */
  k: number
  /** recolour only above the waist (trousers keep their own texture) */
  upper?: boolean
}
export interface Selection {
  skin: string
  skinColor: string
  /** fixed multiplier on the photo texture (light and mid tones); otherwise derived from skinColor */
  skinTint?: [number, number, number]
  outfit?: string
  outfitTint?: Tint
  shoes?: string
  hair?: string
  /** a style cut out of a fuller one: see DyeOpts.clip */
  hairClip?: { halfX?: number; minY?: number }
  hat?: string
  hatTint?: string
  brows: string
  lashes: string
}

/** styles cut from a fuller mesh (rest-space units): a mohawk strip, a skin fade's shaved sides */
const HAIR_CLIP: Record<string, { halfX?: number; minY?: number }> = {
  'hair-fade': { minY: 0.788 },
  'hair-undercut': { minY: 0.781 },
}

/** top item → outfit proxy, shoes and how the item's colour goes on it */
type Fit = { f: string; m: string; shoes: [string, string]; tint?: 'upper' | 'all' | 'none'; tintF?: 'upper' | 'all' | 'none' }
const casual = (f: string, m = f, tint: Fit['tint'] = 'upper'): Fit => ({ f, m, shoes: ['shoes06', 'shoes06'], tint })
const OUTFIT: Record<string, Fit> = {
  'top-jacket': { ...casual('male_casualsuit05'), shoes: ['shoes03', 'shoes03'] },
  'top-hoodie': casual('male_casualsuit03'),
  'top-tank': { ...casual('female_sportsuit01_racer', 'male_casualsuit06'), tint: 'upper' },
  'top-shirt': casual('male_casualsuit01'),
  // female tees: MakeHuman's casual tee (its logo is painted off at build time, scripts/delogo.py)
  'top-tee': { ...casual('female_casualsuit01', 'male_casualsuit06', 'none'), tintF: 'upper' },
  'top-bomber': casual('male_casualsuit05'),
  'top-track': { ...casual('female_sportsuit01', 'male_casualsuit03') },
  'top-hawaii': { ...casual('toigo_bodice_dress_with_lace_ruffle_skirt', 'male_casualsuit03'), shoes: ['shoes04', 'shoes06'] },
  'top-leather': { ...casual('male_casualsuit05'), shoes: ['shoes03', 'shoes03'] },
  'top-suit': { f: 'toigo_female_double-breasted_suit', m: 'toigo_male_double-breasted_suit', shoes: ['shoes04', 'shoes04'], tint: 'all' },
  'top-racer': { f: 'female_sportsuit01_racer', m: 'male_worksuit01', shoes: ['shoes06', 'shoes03'], tint: 'all' },
  'top-gold': { f: 'toigo_halter_dress_with_fluted_skirt', m: 'toigo_suit_with_dinner_jacket', shoes: ['shoes04', 'shoes04'], tint: 'upper', tintF: 'all' },
  'top-crew': casual('female_casualsuit02', 'male_casualsuit06'),
  'top-mvp': { ...casual('toigo_cut_out_dress', 'male_casualsuit06'), shoes: ['shoes04', 'shoes06'], tintF: 'all' },
  'top-turtle': { ...casual('female_elegantsuit01', 'male_casualsuit03'), shoes: ['shoes04', 'shoes04'] },
  'top-denim': casual('male_casualsuit05'),
  'top-vest': { f: 'toigo_female_suit', m: 'male_elegantsuit01', shoes: ['shoes04', 'shoes04'], tint: 'upper' },
  'top-puffer': casual('male_casualsuit05'),
  'top-kimono': { f: 'mindfront_kimono', m: 'mindfront_kimono', shoes: ['shoes04', 'shoes04'], tint: 'all' },
}
const DEFAULT_OUTFIT = OUTFIT['top-jacket']

/** hair item → mesh (female / male head); none: shaved or bald (the skin shader draws stubble) */
const HAIR: Record<string, { f: string; m: string } | null> = {
  'hair-buzz': null,
  'hair-none': null,
  'hair-side': { f: 'toigo_inverted_bob', m: 'short02' },
  'hair-curls': { f: 'toigo_curled_under_bob', m: 'culturalibre_hair_05' },
  'hair-long': { f: 'culturalibre_hair_01', m: 'long01' },
  'hair-bun': { f: 'rehmanpolanski_hair_bun_brown', m: 'rehmanpolanski_hair_bun_brown' },
  // a real spiky crest: the procedural strand shells (hair.ts) do it better than any mesh here
  'hair-mohawk': null,
  'hair-undercut': { f: 'short04', m: 'short04' },
  'hair-afro': { f: 'afro01', m: 'afro01' },
  'hair-ponytail': { f: 'ponytail01', m: 'ponytail01' },
  'hair-flattop': { f: 'short03', m: 'short03' },
  'hair-spacebuns': { f: 'elvs_reverse_french_braid_bun', m: 'elvs_reverse_french_braid_bun' },
  'hair-wolf': { f: 'toigo_inverted_bob_with_bangs', m: 'culturalibre_hair_02' },
  'hair-pompadour': { f: 'culturalibre_hair_02', m: 'culturalibre_hair_02' },
  'hair-fade': { f: 'short01', m: 'short01' },
  'hair-slick': { f: 'short04', m: 'short04' },
  'hair-bob': { f: 'toigo_blunt_bob_with_bangs', m: 'bob01' },
  'hair-braids': { f: 'elvs_french_braid_variation', m: 'elvs_french_braid_variation' },
  'hair-dreads': { f: 'elvs_double_mh_braid', m: 'braid01' },
}
const DEFAULT_HAIR = { f: 'toigo_inverted_bob', m: 'short02' }

const BROWS: Record<string, string> = {
  'brow-natural': 'eyebrow001',
  'brow-thick': 'eyebrow002',
  'brow-thin': 'eyebrow006',
  'brow-straight': 'eyebrow003',
  'brow-arched': 'eyebrow009',
  'brow-slit': 'eyebrow001',
  'brow-double': 'eyebrow001',
}

/** hats are drawn to measure over the real hair (accessories.ts); none comes as a mesh */
const HAT: Record<string, string> = {}

/** skin items: light → caucasian texture, mid → asian, dark → african; then tinted to the exact tone */
const HERITAGE: Record<string, string> = {
  'skin-1': 'caucasian', 'skin-7': 'caucasian', 'skin-2': 'caucasian',
  'skin-3': 'asian', 'skin-4': 'asian',
  'skin-5': 'african', 'skin-8': 'african', 'skin-6': 'african',
}

/** light and mid tones: hand-tuned on the photo textures (deriving them from the flat 2D palette washes them out) */
const SKIN_TINT: Record<string, [number, number, number]> = {
  'skin-1': [1, 0.97, 0.95],
  'skin-7': [0.97, 0.84, 0.72],
  'skin-2': [0.98, 0.83, 0.8],
  'skin-3': [0.86, 0.7, 0.53],
  'skin-4': [0.5, 0.35, 0.24],
}

export function selectWear(avatar: AvatarConfig, sex: number, override?: Partial<Selection>): Selection {
  const m = sex >= 0.5
  const g = m ? 'm' : 'f'
  const o = OUTFIT[avatar.top] ?? DEFAULT_OUTFIT
  const item = ITEM[avatar.top]
  const tint = (!m && o.tintF) || o.tint || 'upper'
  const h = avatar.hair in HAIR ? HAIR[avatar.hair] : DEFAULT_HAIR
  const hair = h ? h[g] : undefined
  const sel: Selection = {
    skin: `young_${HERITAGE[avatar.skin] ?? 'caucasian'}_${m ? 'male' : 'female'}`,
    skinColor: ITEM[avatar.skin]?.c ?? '#D49E79',
    skinTint: SKIN_TINT[avatar.skin],
    outfit: o[g],
    outfitTint: tint !== 'none' && item?.c ? { color: item.c, k: 1, upper: tint === 'upper' } : undefined,
    shoes: o.shoes[m ? 1 : 0],
    hair,
    hairClip: hair ? HAIR_CLIP[avatar.hair] : undefined,
    hat: HAT[avatar.head],
    hatTint: ITEM[avatar.head]?.c,
    brows: BROWS[avatar.brows] ?? 'eyebrow001',
    lashes: m ? 'eyelashes01' : 'eyelashes02',
  }
  return { ...sel, ...override }
}

/** every proxy id of a selection, for loading */
export const wearIds = (s: Selection) => [s.outfit, s.shoes, s.hair, s.hat, s.brows, s.lashes].filter((x): x is string => !!x)
