/**
 * Maps the player's look (heritage, sliders) and body items to MakeHuman target weights.
 * The macro maths follow MakeHuman's own modifiers: gender × muscle × weight blend
 * of the "universal" targets plus a race blend, all at age "young".
 */
import { resolveLook, type Look } from '../../game/look'
import type { AvatarConfig } from '../../game/wardrobe'

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

/** heritage of the fictional parents (african, asian, caucasian) */
const RACE: [number, number, number][] = [
  [0, 0, 1], // Lena
  [1, 0, 0], // Amara
  [0, 1, 0], // Mei
  [0.1, 0, 0.9], // Sofia
  [0.25, 0.35, 0.4], // Priya
  [0, 0, 1], // Ingrid
  [1, 0, 0], // Malik
  [0, 1, 0], // Kenji
  [0.25, 0.05, 0.7], // Tomás
  [0, 0, 1], // Erik
  [0.15, 0.2, 0.65], // Darius
  [1, 0, 0], // Kofi
]

/** body build items → [muscle, weight] in MakeHuman's 0…1 scale */
const BUILD: Record<string, [number, number]> = {
  'build-slim': [0.4, 0.22],
  'build-normal': [0.5, 0.45],
  'build-strong': [0.72, 0.55],
  'build-broad': [0.6, 0.75],
  'build-hero': [0.95, 0.5],
}

/** three-way blend weight used by MakeHuman for min/average/max */
function tri(v: number): [number, number, number] {
  v = clamp(v)
  return v < 0.5 ? [1 - v / 0.5, v / 0.5, 0] : [0, 1 - (v - 0.5) / 0.5, (v - 0.5) / 0.5]
}

export interface Shape {
  weights: Record<string, number>
  /** 0 = feminine, 1 = masculine */
  sex: number
  /** overall scale (height slider) */
  scale: number
}

export function sexOf(look: Look) {
  return clamp(((look.sex ?? 0.6) + 1) / 2)
}

export function shapeWeights(a: AvatarConfig, look: Look): Shape {
  const f = resolveLook(look)
  const w: Record<string, number> = {}
  const add = (k: string, v: number) => v && (w[k] = (w[k] ?? 0) + v)
  const pair = (v: number, up: string, down: string, k = 1) => (v > 0 ? add(up, v * k) : add(down, -v * k))

  const sex = sexOf(look)
  const [bm, bw] = BUILD[a.build] ?? BUILD['build-normal']
  const muscle = clamp(bm + f.muscle * 0.3)
  const weight = clamp(bw + f.belly * 0.18 + Math.max(0, f.muscle) * 0.05)
  const ms = tri(muscle), ws = tri(weight)
  const M = ['min', 'average', 'max']
  for (const [g, gw] of [['female', 1 - sex], ['male', sex]] as const) {
    if (!gw) continue
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) add(`universal-${g}-young-${M[i]}muscle-${M[j]}weight`, gw * ms[i] * ws[j])
  }

  // heritage
  const ra = RACE[look.mum] ?? RACE[0], rb = RACE[look.dad] ?? RACE[0]
  const race = ra.map((x, i) => x * (1 - look.mix) + rb[i] * look.mix)
  ;(['african', 'asian', 'caucasian'] as const).forEach((r, i) => {
    add(`${r}-female-young`, race[i] * (1 - sex))
    add(`${r}-male-young`, race[i] * sex)
  })
  if (sex < 0.5) add('female-young-averagemuscle-averageweight-maxcup-averagefirmness', (0.5 - sex) * 0.3 * (0.6 + weight))

  // face sliders
  pair(f.browHeight, 'eyebrows-trans-up', 'eyebrows-trans-down', 0.8)
  pair(f.browDepth, 'eyebrows-trans-forward', 'eyebrows-trans-backward', 0.7)
  pair(f.browDepth, 'forehead-nubian-incr', 'forehead-nubian-decr', 0.4)
  for (const s of ['l', 'r']) {
    pair(f.eyeSize, `${s}-eye-scale-incr`, `${s}-eye-scale-decr`, 0.7)
    pair(f.eyeSpacing, `${s}-eye-trans-out`, `${s}-eye-trans-in`, 0.6)
    pair(f.eyeTilt, `${s}-eye-corner2-up`, `${s}-eye-corner2-down`, 0.8)
    pair(f.cheekbones, `${s}-cheek-bones-incr`, `${s}-cheek-bones-decr`, 0.8)
    pair(f.cheeks, `${s}-cheek-volume-incr`, `${s}-cheek-volume-decr`, 0.8)
    pair(f.earSize, `${s}-ear-scale-incr`, `${s}-ear-scale-decr`, 0.8)
  }
  pair(f.noseWidth, 'nose-scale-horiz-incr', 'nose-scale-horiz-decr', 0.7)
  pair(f.noseLength, 'nose-scale-vert-incr', 'nose-scale-vert-decr', 0.7)
  pair(f.noseBridge, 'nose-scale-depth-incr', 'nose-scale-depth-decr', 0.6)
  pair(f.jawWidth, 'chin-bones-incr', 'chin-bones-decr', 0.8)
  pair(f.jawWidth, 'head-square', 'head-oval', 0.25)
  pair(f.chin, 'chin-prognathism-incr', 'chin-prognathism-decr', 0.7)
  pair(f.chin, 'chin-prominent-incr', 'chin-prominent-decr', 0.4)
  pair(f.chinLength, 'chin-height-incr', 'chin-height-decr', 0.7)
  pair(f.lipFull, 'mouth-upperlip-volume-incr', 'mouth-upperlip-volume-decr', 0.7)
  pair(f.lipFull, 'mouth-lowerlip-volume-incr', 'mouth-lowerlip-volume-decr', 0.7)
  pair(f.mouthWidth, 'mouth-scale-horiz-incr', 'mouth-scale-horiz-decr', 0.6)
  // body sliders
  pair(f.shoulders, 'measure-shoulder-dist-incr', 'measure-shoulder-dist-decr', 0.8)
  pair(f.shoulders, 'torso-vshape-incr', 'torso-vshape-decr', 0.3)
  pair(f.legs, 'measure-upperleg-height-incr', 'measure-upperleg-height-decr', 0.6)
  pair(f.legs, 'measure-lowerleg-height-incr', 'measure-lowerleg-height-decr', 0.6)
  pair(f.neck, 'neck-scale-horiz-incr', 'neck-scale-horiz-decr', 0.7)
  pair(f.neck, 'neck-scale-depth-incr', 'neck-scale-depth-decr', 0.6)
  if (f.belly > 0) add('stomach-pregnant-incr', f.belly * 0.35)
  else add('stomach-pregnant-decr', -f.belly * 0.4)
  if (sex > 0.6 && muscle > 0.6) add('torso-muscle-pectoral-incr', (muscle - 0.6) * 1.2)

  // face shape items
  switch (a.faceShape) {
    case 'shape-round': add('head-round', 0.6); add('head-fat-incr', 0.3); break
    case 'shape-long': add('head-oval', 0.4); add('head-scale-vert-incr', 0.5); add('head-scale-horiz-decr', 0.3); break
    case 'shape-square': add('head-square', 0.6); add('chin-width-incr', 0.4); break
    case 'shape-heart': add('head-invertedtriangular', 0.6); add('chin-width-decr', 0.4); break
    case 'shape-strong': add('head-square', 0.4); add('chin-bones-incr', 0.5); add('chin-prominent-incr', 0.5); break
    default: add('head-oval', 0.4)
  }
  // nose items
  switch (a.nose) {
    case 'nose-wide': add('nose-scale-horiz-incr', 0.5); add('nose-flaring-incr', 0.6); break
    case 'nose-hook': add('nose-hump-incr', 0.9); add('nose-point-down', 0.5); add('nose-scale-depth-incr', 0.3); break
    case 'nose-button': add('nose-point-up', 0.8); add('nose-scale-vert-decr', 0.4); add('nose-volume-decr', 0.3); break
    case 'nose-boxer': add('nose-flaring-incr', 0.7); add('nose-compression-compress', 0.6); add('nose-width1-incr', 0.6); break
    case 'nose-small': add('nose-scale-horiz-decr', 0.4); add('nose-scale-vert-decr', 0.4); add('nose-volume-decr', 0.5); break
  }
  // lip items
  switch (a.lips) {
    case 'lips-full': add('mouth-upperlip-volume-incr', 0.6); add('mouth-lowerlip-volume-incr', 0.6); add('mouth-cupidsbow-incr', 0.4); break
    case 'lips-thin': add('mouth-upperlip-volume-decr', 0.6); add('mouth-lowerlip-volume-decr', 0.5); break
    case 'lips-wide': add('mouth-scale-horiz-incr', 0.6); break
  }
  return { weights: w, sex, scale: 1 + f.height * 0.055 + (sex - 0.5) * 0.06 }
}
