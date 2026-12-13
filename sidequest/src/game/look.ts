/**
 * Fine-tuning of a character beyond the wardrobe items: a heritage blend of two
 * "parents" plus face and body sliders. Purely cosmetic and always free, so it
 * lives next to the avatar (profiles.look) instead of in the item catalog.
 *
 * Every value is a number in [-1, 1] (mix in [0, 1], parents are indices).
 * Mirrored in supabase/migrations/20261216000000_look.sql (checked by look.test.ts).
 */

export const SLIDERS = [
  // face
  { key: 'browHeight', group: 'face', label: 'Brauenhöhe', min: 'tief', max: 'hoch' },
  { key: 'browDepth', group: 'face', label: 'Stirnknochen', min: 'flach', max: 'markant' },
  { key: 'eyeSize', group: 'face', label: 'Augengröße', min: 'klein', max: 'groß' },
  { key: 'eyeTilt', group: 'face', label: 'Augenwinkel', min: 'gesenkt', max: 'gehoben' },
  { key: 'eyeSpacing', group: 'face', label: 'Augenabstand', min: 'eng', max: 'weit' },
  { key: 'noseWidth', group: 'face', label: 'Nasenbreite', min: 'schmal', max: 'breit' },
  { key: 'noseLength', group: 'face', label: 'Nasenlänge', min: 'kurz', max: 'lang' },
  { key: 'noseBridge', group: 'face', label: 'Nasenrücken', min: 'flach', max: 'hoch' },
  { key: 'cheekbones', group: 'face', label: 'Wangenknochen', min: 'weich', max: 'hoch' },
  { key: 'cheeks', group: 'face', label: 'Wangen', min: 'hohl', max: 'voll' },
  { key: 'jawWidth', group: 'face', label: 'Kieferbreite', min: 'schmal', max: 'breit' },
  { key: 'chin', group: 'face', label: 'Kinn', min: 'zurück', max: 'vor' },
  { key: 'chinLength', group: 'face', label: 'Kinnlänge', min: 'kurz', max: 'lang' },
  { key: 'lipFull', group: 'face', label: 'Lippenfülle', min: 'schmal', max: 'voll' },
  { key: 'mouthWidth', group: 'face', label: 'Mundbreite', min: 'klein', max: 'breit' },
  { key: 'earSize', group: 'face', label: 'Ohren', min: 'klein', max: 'groß' },
  // body
  { key: 'height', group: 'body', label: 'Größe', min: 'klein', max: 'groß' },
  { key: 'shoulders', group: 'body', label: 'Schultern', min: 'schmal', max: 'breit' },
  { key: 'muscle', group: 'body', label: 'Muskeln', min: 'wenig', max: 'viel' },
  { key: 'belly', group: 'body', label: 'Bauch', min: 'flach', max: 'rund' },
  { key: 'legs', group: 'body', label: 'Beinlänge', min: 'kurz', max: 'lang' },
  { key: 'neck', group: 'body', label: 'Hals', min: 'schlank', max: 'kräftig' },
] as const

export type SliderKey = (typeof SLIDERS)[number]['key']
export const SLIDER_KEYS = SLIDERS.map((s) => s.key) as SliderKey[]

/** parents: fictional faces, each a set of slider offsets */
export const PARENTS: { name: string; tone: number; face: Partial<Record<SliderKey, number>> }[] = [
  { name: 'Lena', tone: 0, face: { eyeSize: 0.4, noseWidth: -0.4, jawWidth: -0.5, lipFull: 0.3, cheekbones: 0.3, chin: -0.2 } },
  { name: 'Amara', tone: 4, face: { eyeSize: 0.3, noseWidth: 0.4, lipFull: 0.7, cheekbones: 0.6, jawWidth: -0.3 } },
  { name: 'Mei', tone: 1, face: { eyeTilt: 0.5, eyeSize: -0.1, noseBridge: -0.5, cheeks: 0.3, jawWidth: -0.4, chinLength: -0.2 } },
  { name: 'Sofia', tone: 2, face: { browDepth: 0.2, noseLength: 0.3, noseBridge: 0.4, lipFull: 0.4, chin: 0.1 } },
  { name: 'Priya', tone: 3, face: { eyeSize: 0.5, browHeight: 0.3, noseLength: 0.2, lipFull: 0.3, jawWidth: -0.3 } },
  { name: 'Ingrid', tone: 0, face: { noseLength: 0.3, cheekbones: 0.7, eyeSpacing: 0.3, lipFull: -0.3, chinLength: 0.3 } },
  { name: 'Malik', tone: 5, face: { jawWidth: 0.6, noseWidth: 0.5, browDepth: 0.5, lipFull: 0.5, chin: 0.2 } },
  { name: 'Kenji', tone: 1, face: { eyeTilt: 0.4, eyeSize: -0.3, noseBridge: -0.3, jawWidth: 0.3, cheekbones: 0.4 } },
  { name: 'Tomás', tone: 3, face: { browDepth: 0.4, noseLength: 0.5, noseBridge: 0.6, jawWidth: 0.4, chin: 0.4 } },
  { name: 'Erik', tone: 0, face: { browDepth: 0.6, jawWidth: 0.7, chin: 0.6, chinLength: 0.4, eyeSize: -0.3, lipFull: -0.4 } },
  { name: 'Darius', tone: 2, face: { browDepth: 0.5, noseBridge: 0.7, noseLength: 0.4, eyeSpacing: -0.3, jawWidth: 0.3 } },
  { name: 'Kofi', tone: 7, face: { noseWidth: 0.6, lipFull: 0.6, jawWidth: 0.5, cheekbones: 0.4, browHeight: -0.2 } },
]
export const MOTHERS = [0, 1, 2, 3, 4, 5]
export const FATHERS = [6, 7, 8, 9, 10, 11]

/** sex: body type from -1 (feminine) to 1 (masculine), independent of the parents */
export type Look = { mum: number; dad: number; mix: number; sex: number } & Record<SliderKey, number>

export const DEFAULT_LOOK: Look = { mum: 3, dad: 8, mix: 0.5, sex: 0.6, ...(Object.fromEntries(SLIDER_KEYS.map((k) => [k, 0])) as Record<SliderKey, number>) }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** round to 2 decimals so saved JSON stays small and stable */
const r2 = (v: number) => Math.round(v * 100) / 100

/** Accepts anything stored and returns a complete, valid look. */
export function normalizeLook(raw: unknown): Look {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out = { ...DEFAULT_LOOK }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  const mum = num(r.mum), dad = num(r.dad), mix = num(r.mix), sex = num(r.sex)
  if (mum !== undefined) out.mum = clamp(Math.round(mum), 0, PARENTS.length - 1)
  if (dad !== undefined) out.dad = clamp(Math.round(dad), 0, PARENTS.length - 1)
  if (mix !== undefined) out.mix = r2(clamp(mix, 0, 1))
  if (sex !== undefined) out.sex = r2(clamp(sex, -1, 1))
  for (const k of SLIDER_KEYS) {
    const v = num(r[k])
    if (v !== undefined) out[k] = r2(clamp(v, -1, 1))
  }
  return out
}

/** final face/body values: parents blended by mix, plus the player's own sliders */
export function resolveLook(look: Look): Record<SliderKey, number> {
  const a = PARENTS[look.mum].face, b = PARENTS[look.dad].face
  const out = {} as Record<SliderKey, number>
  for (const k of SLIDER_KEYS) out[k] = clamp((a[k] ?? 0) * (1 - look.mix) + (b[k] ?? 0) * look.mix + look[k], -1.5, 1.5)
  return out
}

export function randomLook(): Look {
  const rnd = () => r2((Math.random() * 2 - 1) * 0.5)
  return {
    mum: MOTHERS[Math.floor(Math.random() * MOTHERS.length)],
    dad: FATHERS[Math.floor(Math.random() * FATHERS.length)],
    mix: r2(Math.random()),
    sex: Math.random() < 0.5 ? r2(-0.6 - Math.random() * 0.4) : r2(0.6 + Math.random() * 0.4),
    ...(Object.fromEntries(SLIDER_KEYS.map((k) => [k, rnd()])) as Record<SliderKey, number>),
  }
}

/** skin item suggested by the parents' tones (skin-1 … skin-8 sorted light → dark) */
const TONE_SKIN = ['skin-1', 'skin-7', 'skin-2', 'skin-3', 'skin-4', 'skin-5', 'skin-8', 'skin-6']
export function heritageSkin(look: Look): string {
  const t = PARENTS[look.mum].tone * (1 - look.mix) + PARENTS[look.dad].tone * look.mix
  return TONE_SKIN[clamp(Math.round(t), 0, TONE_SKIN.length - 1)]
}
