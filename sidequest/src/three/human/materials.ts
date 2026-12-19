/**
 * Materials for the realistic character. Facial features that would need a hand-painted
 * texture (brows, lips colour, stubble, make-up, marks) are drawn analytically in the skin
 * shader from each vertex's rest position on the base mesh, so they follow every morph.
 */
import * as THREE from 'three'
import { CUT_GLSL } from './cut'
import { HAIRLINE_GLSL } from './hairline'

export const NOISE = /* glsl */ `
float sqHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sqNoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sqHash(i), sqHash(i + vec3(1,0,0)), f.x), mix(sqHash(i + vec3(0,1,0)), sqHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sqHash(i + vec3(0,0,1)), sqHash(i + vec3(1,0,1)), f.x), mix(sqHash(i + vec3(0,1,1)), sqHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float sqFbm(vec3 p){ return sqNoise(p) * 0.55 + sqNoise(p * 2.03) * 0.3 + sqNoise(p * 4.1) * 0.15; }
`

export interface SkinOpts {
  skin: string
  eyeL: THREE.Vector3
  eyeR: THREE.Vector3
  brows: string
  browColor: string
  beard: string
  beardColor: string
  makeup: string
  makeupColor?: string
  marks: string
  hair: string
  sex: number
  /** transparent tattoo canvas wrapped around both forearms/upper arms */
  tattoo?: THREE.Texture
  /** rest-space left shoulder and wrist joints */
  armS?: THREE.Vector3
  armW?: THREE.Vector3
  /** photo skin texture (MakeHuman CC0) and the tint that brings it to the chosen tone */
  map?: THREE.Texture
  mapTint?: THREE.Color
  /** brows come as their own mesh: the shader draws none */
  noBrows?: boolean
  /** clothes are real meshes that hide the body under them: no garment cut */
  noCut?: boolean
  /** no hair mesh (buzz cut): the shader draws the shaved hair */
  scalp?: boolean
}

const BROWS: Record<string, [number, number, number, number]> = {
  // thickness (m), arch, density, slit (0 none, 1 one, 2 two)
  'brow-natural': [0.0036, 0.004, 0.85, 0],
  'brow-thick': [0.0052, 0.003, 1, 0],
  'brow-thin': [0.0019, 0.005, 0.9, 0],
  'brow-straight': [0.0034, 0.0005, 0.9, 0],
  'brow-arched': [0.0031, 0.008, 0.9, 0],
  'brow-slit': [0.0038, 0.004, 0.9, 1],
  'brow-double': [0.0038, 0.004, 0.9, 2],
}
const BEARD: Record<string, number> = { 'beard-none': 0, 'beard-stubble': 1, 'beard-full': 2, 'beard-goatee': 3, 'beard-moustache': 4 }
const MAKEUP: Record<string, number> = {
  'mk-none': 0, 'mk-blush': 1, 'mk-liner': 2, 'mk-wing': 3, 'mk-red': 4, 'mk-smokey': 5, 'mk-berry': 6, 'mk-chrome': 7, 'mk-glitter': 8, 'mk-neon': 9, 'mk-war': 10,
}
const MARKS: Record<string, number> = { 'mark-none': 0, 'mark-mole': 1, 'mark-freckles': 2, 'mark-scar': 3, 'mark-eyescar': 4, 'mark-plaster': 5, 'mark-star': 6, 'mark-tear': 7 }
/** hair styles that leave stubble-like hair on the scalp skin */
const SCALP: Record<string, number> = { 'hair-buzz': 1, 'hair-fade': 0.7, 'hair-undercut': 0.6, 'hair-mohawk': 0.5 }

const lin = (c: string) => new THREE.Color(c)

export function skinMaterial(o: SkinOpts, cut: Record<string, THREE.IUniform> = {}, hair: Record<string, THREE.IUniform> = {}) {
  const base = lin(o.skin)
  const hsl = { h: 0, s: 0, l: 0 }
  base.getHSL(hsl)
  const dark = 1 - hsl.l // 0 light … 1 dark
  const lipC = base.clone().lerp(lin('#9E4352'), 0.32 - dark * 0.12).multiplyScalar(0.86 - dark * 0.08)
  const mat = new THREE.MeshPhysicalMaterial({
    color: o.map ? o.mapTint ?? new THREE.Color(1, 1, 1) : base,
    map: o.map ?? null,
    roughness: 0.55,
    metalness: 0,
    // velvet rim of skin; with a photo texture it must stay faint or it veils the tone
    sheen: o.map ? 0.12 : 0.35,
    sheenRoughness: 0.75,
    sheenColor: o.map ? base.clone().multiplyScalar(0.5) : base.clone().lerp(lin('#FFD9C4'), 0.4),
    clearcoat: 0.06,
    clearcoatRoughness: 0.45,
  })
  const [bt, ba, bd, bs] = BROWS[o.brows] ?? BROWS['brow-natural']
  const uniforms = {
    uEyeL: { value: o.eyeL },
    uEyeR: { value: o.eyeR },
    uLip: { value: lipC },
    uBrow: { value: lin(o.browColor).multiplyScalar(0.85) },
    uBrowShape: { value: new THREE.Vector4(bt, ba, o.noBrows ? 0 : bd, bs) },
    uTex: { value: o.map ? 1 : 0 },
    uNoCut: { value: o.noCut ? 1 : 0 },
    uScalpOn: { value: o.scalp ? 1 : 0 },
    uBeard: { value: lin(o.beardColor) },
    uBeardStyle: { value: BEARD[o.beard] ?? 0 },
    uSex: { value: o.sex },
    uMk: { value: MAKEUP[o.makeup] ?? 0 },
    uMkC: { value: lin(o.makeupColor ?? '#C62F45') },
    uMark: { value: MARKS[o.marks] ?? 0 },
    uScalp: { value: SCALP[o.hair] ?? (o.hair === 'hair-none' ? 0 : 0) },
    uDark: { value: dark },
    uTat: { value: o.tattoo ?? null },
    uTatOn: { value: o.tattoo ? 1 : 0 },
    uArmS: { value: o.armS ?? new THREE.Vector3() },
    uArmW: { value: o.armW ?? new THREE.Vector3() },
  }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, cut, hair)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nattribute float lip;\nattribute float hcov;\nvarying vec3 vRest;\nvarying float vLip;\nvarying float vCov;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest; vLip = lip; vCov = hcov;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vRest; varying float vLip; varying float vCov;
uniform vec3 uEyeL, uEyeR, uLip, uBrow, uBeard, uMkC;
uniform vec4 uBrowShape;
uniform float uBeardStyle, uSex, uMk, uMark, uScalp, uDark, uTatOn, uTex, uNoCut, uScalpOn;
uniform sampler2D uTat;
uniform vec3 uArmS, uArmW;
float gRough = 0.55;
${NOISE}
${CUT_GLSL}
${HAIRLINE_GLSL}
// distance to one brow in the face plane; t runs inner (0) → outer (1)
vec2 browField(vec3 p, vec3 eye, float side){
  float d = abs(eye.x);
  float x = (p.x * side - 0.008) / (d + 0.024);
  float t = clamp(x, 0.0, 1.0);
  float arch = uBrowShape.y * sin(3.14159 * pow(t, 0.75)) - 0.004 * t * t;
  float y = eye.y + 0.0155 + arch + (1.0 - t) * 0.0;
  float w = uBrowShape.x * mix(1.15, 0.35, smoothstep(0.35, 1.05, t));
  float dy = abs(p.y - y);
  float outside = max(0.0, abs(x - 0.5) - 0.5) * (d + 0.024);
  return vec2(length(vec2(dy, outside)) - w, t);
}
`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
if (uNoCut < 0.5 && garment(vRest).x > 0.012) discard;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 p = vRest;
  vec3 eyeL = uEyeL, eyeR = uEyeR;
  vec3 eye = p.x > 0.0 ? eyeL : eyeR;
  float side = p.x > 0.0 ? 1.0 : -1.0;
  float front = smoothstep(eye.z - 0.035, eye.z - 0.01, p.z);
  float headY = eye.y;
  // skin tone variation: warm cheeks, nose and ears, cooler jaw, pores
  float n = sqFbm(p * 900.0);
  vec3 col = diffuseColor.rgb;
  // a photo texture already has pores, flushes and lips: the painted ones only without it
  float paint = 1.0 - uTex;
  col *= mix(1.0, 0.94 + n * 0.1, paint);
  vec2 cheek = vec2(abs(p.x) - abs(eye.x) - 0.006, p.y - (eye.y - 0.03));
  float cheekM = exp(-dot(cheek, cheek) / 0.00022) * front;
  float noseM = exp(-(p.x * p.x) / 0.00008 - pow(p.y - (eye.y - 0.03), 2.0) / 0.0004) * smoothstep(eye.z, eye.z + 0.02, p.z);
  float earM = smoothstep(abs(eye.x) + 0.045, abs(eye.x) + 0.06, abs(p.x)) * step(headY - 0.05, p.y) * step(p.y, headY + 0.03);
  col = mix(col, col * vec3(1.06, 0.86, 0.84), (cheekM * 0.35 + noseM * 0.3 + earM * 0.3) * (1.0 - uDark * 0.6) * paint);
  // around the eyes slightly darker
  vec2 eo = vec2(p.x - eye.x, (p.y - eye.y) * 1.5);
  float orbit = exp(-dot(eo, eo) / 0.0003) * front;
  col *= 1.0 - orbit * 0.12 * paint;

  // the eye socket the eyeball does not fill: in shadow, not the texture's pink
  // (the outer corner of the eye, beside the eyeball and behind its front)
  float sock = (1.0 - smoothstep(0.018, 0.0205, length(p - eye))) * (1.0 - smoothstep(0.003, 0.007, p.z - eye.z));
  col = mix(col, vec3(0.07, 0.04, 0.04), sock * 0.88);
  // lips
  float lipM = smoothstep(0.28, 0.62, vLip);
  vec3 lipC = uLip;
  if (uMk == 4.0) lipC = uMkC * 0.85;
  if (uMk == 6.0) lipC = vec3(0.30, 0.04, 0.12);
  if (uMk == 7.0) lipC = vec3(0.75, 0.75, 0.82);
  float lipK = uTex > 0.5 ? (uMk == 4.0 || uMk == 6.0 || uMk == 7.0 ? 0.8 : 0.0) : 0.88;
  col = mix(col, lipC, lipM * lipK);
  gRough = mix(0.55, uMk == 7.0 ? 0.15 : 0.38, lipM);

  // brows
  vec2 bf = browField(p, eye, side);
  float hairN = sqNoise(vec3(p.x * 2600.0, p.y * 600.0 + p.x * 900.0 * side, p.z * 900.0));
  float brow = (1.0 - smoothstep(-0.0012, 0.0006, bf.x + (hairN - 0.5) * 0.0018)) * front * step(p.y, headY + 0.05);
  brow *= uBrowShape.z * (0.75 + hairN * 0.35);
  if (uBrowShape.w > 0.0) {
    float cut = abs(bf.y - 0.72) < 0.045 ? 1.0 : 0.0;
    if (uBrowShape.w > 1.5) cut = max(cut, abs(bf.y - 0.58) < 0.04 ? 1.0 : 0.0);
    brow *= 1.0 - cut;
  }
  col = mix(col, uBrow, clamp(brow, 0.0, 0.95));

  // beard regions (rest space: below the cheekbones, in front of the ears)
  float jaw = smoothstep(eye.y - 0.035, eye.y - 0.055, p.y) * smoothstep(abs(eye.x) + 0.052, abs(eye.x) + 0.035, abs(p.x));
  float neckCut = smoothstep(eye.y - 0.135, eye.y - 0.11, p.y + max(0.0, -p.z + eye.z - 0.06) * 0.6);
  float mouthY = eye.y - 0.075;
  float stache = smoothstep(0.03, 0.02, abs(p.x)) * smoothstep(mouthY - 0.002, mouthY + 0.004, p.y) * smoothstep(mouthY + 0.024, mouthY + 0.016, p.y);
  float chinM = smoothstep(0.024, 0.014, abs(p.x)) * smoothstep(mouthY - 0.006, mouthY - 0.012, p.y);
  float fullM = jaw * neckCut * front * (1.0 - lipM);
  float bn = sqNoise(p * 2200.0);
  float beard = 0.0;
  if (uBeardStyle == 1.0) beard = fullM * 0.42 * (0.6 + bn * 0.6);
  if (uBeardStyle == 2.0) beard = fullM * (0.78 + bn * 0.3);
  if (uBeardStyle == 3.0) beard = max(chinM, stache) * neckCut * (0.8 + bn * 0.3) * (1.0 - lipM);
  if (uBeardStyle == 4.0) beard = stache * (0.85 + bn * 0.3) * (1.0 - lipM);
  // a hint of shadow for masculine faces without a beard
  if (uBeardStyle == 0.0) beard = fullM * max(0.0, uSex - 0.55) * 0.22 * (0.5 + bn);
  col = mix(col, uBeard * 0.8, clamp(beard, 0.0, 0.92));
  gRough = mix(gRough, 0.8, clamp(beard, 0.0, 1.0));

  // roots under the hair, stubble on shaved sides
  float hn = (sqNoise(p * 900.0) - 0.5) * 0.008;
  float roots = smoothstep(-0.003, 0.004, hairline(p) + hn) * max(paint, uScalpOn);

  col = mix(col, uBrow * 0.55, roots * 0.85 * (0.6 + bn * 0.5));
  // under a worn hair mesh (coverage measured on the body): hair-dark scalp, no bald gaps
  col = mix(col, uBrow * 0.45, smoothstep(0.35, 0.95, vCov) * 0.92);
  // shaved sides: dark natural stubble, whatever the dye on top
  float sideK = smoothstep(-0.012, 0.01, hairlineK(p, 0.0) + hn * 2.0);
  float dots = smoothstep(0.45, 0.75, sqNoise(p * 2600.0));
  col = mix(col, mix(col * 0.55, vec3(0.06, 0.05, 0.05), 0.45), max(sideK - roots, 0.0) * max(paint, uScalpOn) * (uHL2.y > 0.5 && uHL2.y < 2.5 ? 1.0 : 0.0) * (0.18 + dots * 0.4));

  // make-up
  vec2 ed = vec2((p.x - eye.x) * side, p.y - eye.y);
  float lid = exp(-pow(length(vec2(ed.x * 0.85, max(0.0, ed.y - 0.002) * 1.6)), 2.0) / 0.00012) * step(eye.y - 0.002, p.y) * front;
  float lashLine = smoothstep(0.0024, 0.0008, abs(length(vec2(ed.x * 0.72, ed.y * 1.1 - 0.0005)) - 0.0118)) * step(eye.y - 0.001, p.y) * front;
  float wing = smoothstep(0.0016, 0.0004, abs(ed.y - 0.004 - (ed.x - 0.014) * 0.5)) * step(0.012, ed.x) * step(ed.x, 0.024) * front;
  vec2 ck = vec2(abs(p.x) - abs(eye.x) - 0.004, p.y - (eye.y - 0.032));
  float blush = exp(-dot(ck, ck) / 0.00028) * front;
  if (uMk == 1.0) col = mix(col, vec3(0.85, 0.36, 0.42), blush * 0.45);
  if (uMk == 2.0 || uMk == 3.0) col = mix(col, vec3(0.03, 0.02, 0.04), max(lashLine, uMk == 3.0 ? wing : 0.0) * 0.95);
  if (uMk == 5.0) col = mix(col, uMkC * 0.6, lid * 0.75);
  if (uMk == 8.0) { float g = step(0.82, sqHash(floor(p * 4000.0))); col = mix(col, uMkC, lid * 0.4); col += g * lid * vec3(0.9); }
  if (uMk == 9.0) col = mix(col, uMkC * 1.3, max(lashLine, wing) * 0.95);
  if (uMk == 10.0) { float stripe = step(abs(p.y - (eye.y - 0.022)), 0.0035) * smoothstep(abs(eye.x) + 0.035, abs(eye.x), abs(p.x)) * front; col = mix(col, vec3(0.06, 0.05, 0.08), stripe * 0.9); }
  if (uMk >= 4.0 && uMk <= 7.0 || uMk == 1.0) {}

  // marks
  if (uMark == 1.0) { vec2 m = vec2(p.x - (eye.x * -0.9), p.y - (eye.y - 0.058)); col = mix(col, vec3(0.2, 0.12, 0.1), smoothstep(0.0019, 0.0013, length(m)) * front); }
  if (uMark == 2.0) { float f = step(0.86, sqHash(floor(p * 1800.0))) * exp(-pow(p.y - (eye.y - 0.025), 2.0) / 0.0003) * smoothstep(abs(eye.x) + 0.04, 0.0, abs(p.x)) * front; col = mix(col, col * vec3(0.72, 0.5, 0.38), f * 0.8); }
  if (uMark == 3.0) { float s = smoothstep(0.0012, 0.0003, abs((p.y - (eye.y - 0.04)) + (p.x + abs(eye.x) + 0.01) * 0.7)) * step(abs(p.x + abs(eye.x) + 0.01), 0.014) * step(p.x, 0.0) * front; col = mix(col, col * vec3(1.15, 0.85, 0.85), s); }
  if (uMark == 4.0) { float s = smoothstep(0.0011, 0.0003, abs(p.x - eyeL.x - 0.004 + (p.y - eye.y) * 0.15)) * step(abs(p.y - eye.y), 0.028) * step(0.0, p.x) * front; col = mix(col, col * vec3(1.15, 0.82, 0.82), s); }
  if (uMark == 5.0) { vec2 q = vec2(p.x - eyeL.x - 0.006, p.y - eyeL.y + 0.034); vec2 a = abs(vec2(q.x * 0.8 + q.y * 0.6, -q.x * 0.6 + q.y * 0.8)); float pl = step(a.x, 0.012) * step(a.y, 0.0045) * front; col = mix(col, vec3(0.93, 0.8, 0.66), pl); }
  if (uMark == 6.0) { vec2 q = vec2(p.x - eyeR.x + 0.004, p.y - eyeR.y + 0.028); float a = atan(q.y, q.x); float r = length(q); float star = step(r, 0.0035 * (0.55 + 0.45 * cos(5.0 * a))) * front; col = mix(col, vec3(0.1, 0.08, 0.14), star); }
  if (uMark == 7.0) { vec2 q = vec2(p.x - eyeR.x, (p.y - eyeR.y + 0.02) * 0.7); float tear = smoothstep(0.0022, 0.0016, length(q + vec2(0.0, max(0.0, q.y) * 0.6))) * front; col = mix(col, vec3(0.08, 0.06, 0.12), tear); }

  // tattoo wrapped around the arm: v along shoulder → wrist, u around the arm
  if (uTatOn > 0.5) {
    vec3 q = vec3(abs(p.x), p.y, p.z);
    vec3 D = uArmW - uArmS;
    float t = dot(q - uArmS, D) / dot(D, D);
    if (t > 0.08 && t < 0.98 && abs(p.x) > uArmS.x - 0.01) {
      vec3 r = q - (uArmS + D * t);
      vec3 e1 = normalize(cross(D, vec3(0.0, 0.0, 1.0)));
      vec3 e2 = normalize(cross(D, e1));
      float ang = atan(dot(r, e2), dot(r, e1)) * (p.x > 0.0 ? 1.0 : -1.0);
      vec4 tc = texture2D(uTat, vec2(ang / 6.28318 + 0.5, 1.0 - (t - 0.08) / 0.9));
      // ink sits under the skin: slightly soft, never fully opaque
      col = mix(col, tc.rgb * mix(0.85, 1.0, tc.a), tc.a * 0.88);
    }
  }

  diffuseColor.rgb = col;
}
`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  // micro relief: pores and fine unevenness as a screen-space bump, faded out where a pixel covers several pores
  vec3 q = vRest * 2600.0;
  float fw = length(fwidth(q));
  float k = 1.0 - smoothstep(0.35, 1.1, fw);
  if (k > 0.0) {
    float pore = smoothstep(0.6, 0.85, sqNoise(q)) + smoothstep(0.66, 0.9, sqNoise(q * 1.9 + 7.0)) * 0.6;
    float h = (0.6 * sqNoise(vRest * 700.0) - pore) * 0.00009 * k;
    vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    normal = normalize(abs(det) * normal - grad);
    roughnessFactor = min(1.0, roughnessFactor + pore * 0.08 * k);
  }
}`,
      )
  }
  mat.customProgramCacheKey = () => 'sq-skin-v5'
  return mat
}

/** procedural eye texture: sclera, iris fibres, limbal ring, pupil, catchlight comes from the env */
const eyeTex = new Map<string, THREE.CanvasTexture>()
function eyeTexture(iris: string, glow: boolean, photo?: CanvasImageSource) {
  const key = iris + glow + (photo ? 'p' : '')
  const hit = eyeTex.get(key)
  if (hit) return hit
  const S = photo ? 512 : 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d', { willReadFrequently: !!photo })!
  if (photo) {
    photoEye(g, S, photo, iris, glow)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    eyeTex.set(key, t)
    return t
  }
  // sclera with faint vessels and edge shading
  const sc = g.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.55)
  sc.addColorStop(0, '#F4EEEA')
  sc.addColorStop(1, '#D9C4C0')
  g.fillStyle = sc
  g.fillRect(0, 0, S, S)
  g.strokeStyle = 'rgba(170,60,60,0.18)'
  g.lineWidth = 0.8
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    g.beginPath()
    g.moveTo(S / 2 + Math.cos(a) * S * 0.48, S / 2 + Math.sin(a) * S * 0.48)
    g.quadraticCurveTo(S / 2 + Math.cos(a + 0.2) * S * 0.38, S / 2 + Math.sin(a + 0.2) * S * 0.38, S / 2 + Math.cos(a) * S * 0.3, S / 2 + Math.sin(a) * S * 0.3)
    g.stroke()
  }
  const R = S * 0.215
  const col = new THREE.Color(iris)
  const deep = col.clone().multiplyScalar(0.45).getStyle()
  const ir = g.createRadialGradient(S / 2, S / 2, R * 0.25, S / 2, S / 2, R)
  ir.addColorStop(0, col.clone().lerp(new THREE.Color('#E8C27A'), 0.35).getStyle())
  ir.addColorStop(0.55, col.getStyle())
  ir.addColorStop(1, deep)
  g.fillStyle = ir
  g.beginPath()
  g.arc(S / 2, S / 2, R, 0, Math.PI * 2)
  g.fill()
  // fibres
  for (let i = 0; i < 160; i++) {
    const a = Math.random() * Math.PI * 2
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.16)'
    g.lineWidth = 0.6 + Math.random()
    g.beginPath()
    g.moveTo(S / 2 + Math.cos(a) * R * 0.3, S / 2 + Math.sin(a) * R * 0.3)
    g.lineTo(S / 2 + Math.cos(a + 0.05) * R * 0.95, S / 2 + Math.sin(a + 0.05) * R * 0.95)
    g.stroke()
  }
  // limbal ring + pupil
  g.strokeStyle = 'rgba(10,8,12,0.75)'
  g.lineWidth = R * 0.12
  g.beginPath()
  g.arc(S / 2, S / 2, R * 0.95, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#060508'
  g.beginPath()
  g.arc(S / 2, S / 2, R * 0.36, 0, Math.PI * 2)
  g.fill()
  if (glow) {
    g.strokeStyle = 'rgba(255,255,255,0.5)'
    g.lineWidth = 1.5
    g.beginPath()
    g.arc(S / 2, S / 2, R * 0.62, 0, Math.PI * 2)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  eyeTex.set(key, t)
  return t
}

/**
 * a real eye photo recoloured to the chosen iris: the photo's own light and dark fibres, crypts and
 * limbal ring stay, the hue comes from the pick; the sclera keeps its veins but is toned down
 */
function photoEye(g: CanvasRenderingContext2D, S: number, photo: CanvasImageSource, iris: string, glow: boolean) {
  g.drawImage(photo, 0, 0, S, S)
  const img = g.getImageData(0, 0, S, S)
  const d = img.data
  const col = new THREE.Color(iris)
  // sRGB 0..255 of the pick, and a lighter tone for the collarette near the pupil
  const [cr, cg, cb] = [col.r, col.g, col.b].map((v) => Math.round(THREE.MathUtils.clamp(v, 0, 1) * 255))
  const R = S * 0.215
  const mid = S / 2
  // the photo iris is dark brown: its mean light, so the pick shows at its own brightness
  const mean = 30
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4
      const r = Math.hypot(x + 0.5 - mid, y + 0.5 - mid) / R
      const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114)
      if (r < 1.04) {
        // iris: keep the fibre pattern as light and dark around the pick; pupil stays black
        const k = THREE.MathUtils.smoothstep(r, 0.34, 0.42) * (1 - THREE.MathUtils.smoothstep(r, 0.96, 1.04))
        const s = Math.min(2.0, l / mean) * (glow ? 1.25 : 1)
        const grey = (cr * 0.299 + cg * 0.587 + cb * 0.114) * (glow ? 0 : 0.45)
        const warm = (1 - THREE.MathUtils.smoothstep(r, 0.42, 0.62)) * 0.25
        // real irises are muted: a third of the way to grey
        const sat = glow ? 1 : 0.55
        const ir = (cr * sat + grey) * s * (1 - warm) + 230 * warm * s * 0.5
        const ig = (cg * sat + grey) * s * (1 - warm) + 180 * warm * s * 0.5
        const ib = (cb * sat + grey) * s * (1 - warm) + 110 * warm * s * 0.5
        d[i] = d[i] * (1 - k) + Math.min(255, ir) * k
        d[i + 1] = d[i + 1] * (1 - k) + Math.min(255, ig) * k
        d[i + 2] = d[i + 2] * (1 - k) + Math.min(255, ib) * k
        if (r < 0.4) {
          const p = 1 - THREE.MathUtils.smoothstep(r, 0.34, 0.4)
          d[i] *= 1 - p * 0.9
          d[i + 1] *= 1 - p * 0.9
          d[i + 2] *= 1 - p * 0.9
        }
      } else {
        // sclera: not paper white, a touch warmer and darker towards the corners
        const edge = THREE.MathUtils.smoothstep(r, 1.2, 2.3)
        const dim = 0.95 - edge * 0.12
        d[i] = d[i] * dim
        d[i + 1] = d[i + 1] * dim * 0.97
        d[i + 2] = d[i + 2] * dim * 0.95
      }
    }
  }
  g.putImageData(img, 0, 0)
}

export function eyeMaterial(iris: string, glow = false, photo?: CanvasImageSource) {
  return new THREE.MeshPhysicalMaterial({
    map: eyeTexture(iris, glow, photo),
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    emissive: glow ? new THREE.Color(iris) : new THREE.Color('#000000'),
    emissiveIntensity: glow ? 0.25 : 0,
  })
}

/** lashes: thin tapering strands on the MakeHuman lash strips */
export function lashMaterial(eyeL: THREE.Vector3, eyeR: THREE.Vector3, strength: number) {
  const mat = new THREE.MeshStandardMaterial({ color: '#0E0B10', roughness: 0.7, side: THREE.DoubleSide, transparent: true, depthWrite: false })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uEyeL = { value: eyeL }
    sh.uniforms.uEyeR = { value: eyeR }
    sh.uniforms.uK = { value: strength }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uEyeL, uEyeR;\nuniform float uK;')
      .replace(
        '#include <alphatest_fragment>',
        `{
  vec3 e = vRest.x > 0.0 ? uEyeL : uEyeR;
  float tip = clamp((length(vRest - e) - 0.0125) / 0.006, 0.0, 1.0);
  float a = atan(vRest.y - e.y, (vRest.x - e.x) * sign(vRest.x));
  float s = fract(a * 70.0 + sin(a * 23.0) * 0.4);
  float w = mix(0.42, 0.08, tip);
  diffuseColor.a = smoothstep(w, w * 0.4, abs(s - 0.5)) * (1.0 - tip * tip) * uK;
  if (diffuseColor.a < 0.02) discard;
}`,
      )
  }
  mat.customProgramCacheKey = () => 'sq-lash-v1'
  return mat
}
