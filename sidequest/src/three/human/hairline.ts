/**
 * Hairline on the base mesh (rest space): how far above the hairline a point sits, in metres.
 * Used by the hair shells (where hair grows) and by the skin shader (dark roots under hair).
 * The JavaScript twin must stay in sync with the GLSL.
 */
import * as THREE from 'three'

export interface Hairline {
  /** head centre on the base mesh */
  c: THREE.Vector3
  /** front, temple, sideburn, ear-top, nape heights (rest space) */
  front: number
  temple: number
  burn: number
  ear: number
  nape: number
  /** 0 full, 1 mohawk strip, 2 top only (undercut / fade), 3 none */
  kind: number
}

export const HAIRLINE_GLSL = /* glsl */ `
uniform vec3 uHC;
uniform vec4 uHL;
uniform vec2 uHL2;
float hairlineK(vec3 p, float kind){
  if (kind > 2.5) return -1.0;
  vec3 h = p - uHC;
  float phi = abs(atan(h.x, h.z));
  float hl;
  if (phi < 0.55) hl = uHL.x;
  else if (phi < 1.0) hl = mix(uHL.x, uHL.y, (phi - 0.55) / 0.45);
  else if (phi < 1.3) hl = mix(uHL.y, uHL.z, (phi - 1.0) / 0.3);
  else if (phi < 1.5) hl = mix(uHL.z, uHL.w, (phi - 1.3) / 0.2);
  else if (phi < 2.0) hl = uHL.w;
  else if (phi < 2.6) hl = mix(uHL.w, uHL2.x, (phi - 2.0) / 0.6);
  else hl = uHL2.x;
  float d = p.y - hl;
  if (kind == 1.0) d = min(d, 0.022 - abs(p.x));
  if (kind == 2.0) d = min(d, p.y - (uHC.y + 0.028));
  return d;
}
float hairline(vec3 p){ return hairlineK(p, uHL2.y); }
`

export function hairline(h: Hairline, x: number, y: number, z: number) {
  if (h.kind > 2.5) return -1
  const phi = Math.abs(Math.atan2(x - h.c.x, z - h.c.z))
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  let hl: number
  if (phi < 0.55) hl = h.front
  else if (phi < 1.0) hl = lerp(h.front, h.temple, (phi - 0.55) / 0.45)
  else if (phi < 1.3) hl = lerp(h.temple, h.burn, (phi - 1.0) / 0.3)
  else if (phi < 1.5) hl = lerp(h.burn, h.ear, (phi - 1.3) / 0.2)
  else if (phi < 2.0) hl = h.ear
  else if (phi < 2.6) hl = lerp(h.ear, h.nape, (phi - 2.0) / 0.6)
  else hl = h.nape
  let d = y - hl
  if (h.kind === 1) d = Math.min(d, 0.022 - Math.abs(x))
  if (h.kind === 2) d = Math.min(d, y - (h.c.y + 0.028))
  return d
}

export function hairlineUniforms(h: Hairline): Record<string, THREE.IUniform> {
  return {
    uHC: { value: h.c },
    uHL: { value: new THREE.Vector4(h.front, h.temple, h.burn, h.ear) },
    uHL2: { value: new THREE.Vector2(h.nape, h.kind) },
  }
}
