/**
 * Garment regions on the base mesh (rest space, A-pose): which part of the tights helper is
 * top, sleeve, trousers or shoe, and how deep inside the garment a point lies. The skin shader
 * uses the same function to hide skin under clothes so nothing pokes through.
 * The JavaScript twin (garment) must stay in sync with the GLSL.
 */
import * as THREE from 'three'

export interface CutParams {
  S: THREE.Vector3 // left shoulder joint
  W: THREE.Vector3 // left wrist joint
  neck: THREE.Vector3 // base of the neck
  hemY: number
  waistY: number
  ankleY: number
  /** sleeve length along the arm: -1 sleeveless (tank), 0 cap, 0.45 short, 1 long */
  sleeve: number
  /** neckline depth in metres (0 crew neck) */
  neckDepth: number
  /** 0 round, 1 V, 2 high (turtleneck) */
  neckShape: number
  /** 0 bare torso, 1 dressed */
  topOn: number
}

export const CUT_GLSL = /* glsl */ `
uniform vec3 uS, uW, uNeck;
uniform float uHemY, uWaistY, uAnkleY, uSleeve, uNeckDepth, uNeckShape, uTopOn;
// x: depth inside the garment in metres (negative outside), y: region 0 none, 1 top, 2 sleeve, 3 trousers, 4 shoe
vec2 garment(vec3 p){
  float a = abs(p.x);
  vec3 q = vec3(a, p.y, p.z);
  vec3 D = uW - uS;
  float t = dot(q - uS, D) / dot(D, D);
  float axis = length(q - (uS + D * clamp(t, 0.0, 1.3)));
  // beyond the wrist everything is hand, however far the fingers spread
  bool arm = t > 0.0 && a > uS.x - 0.015 && (axis < 0.085 || t > 0.95);
  if (arm) {
    if (uTopOn < 0.5 || uSleeve < 0.0) return vec2(-1.0, 0.0);
    return vec2((uSleeve - t) * length(D), 2.0);
  }
  if (p.y < uAnkleY + 0.012) return vec2(uAnkleY + 0.012 - p.y, 4.0);
  float topD = -1.0;
  if (uTopOn > 0.5 && p.y > uHemY) {
    float w = uNeckShape > 0.5 && uNeckShape < 1.5 ? 0.075 : 0.065;
    float k = max(0.0, 1.0 - a / w);
    float shape = uNeckShape > 0.5 && uNeckShape < 1.5 ? k : sqrt(k);
    float front = smoothstep(uNeck.z - 0.03, uNeck.z + 0.03, p.z);
    float cutY = uNeckShape > 1.5 ? uNeck.y + 0.07 : uNeck.y - 0.006 - uNeckDepth * front * shape;
    topD = min(cutY - p.y, p.y - uHemY + 0.02);
    if (uSleeve < 0.0) topD = min(topD, max(uS.x - 0.045 - a, uS.y - 0.075 - p.y));
    if (topD > -0.5) return vec2(topD, 1.0);
  }
  if (p.y < uWaistY) return vec2(min(uWaistY - p.y, p.y - uAnkleY), 3.0);
  return vec2(topD, 1.0);
}
`

/** JavaScript twin of garment() */
export function garment(c: CutParams, x: number, y: number, z: number): [number, number] {
  const a = Math.abs(x)
  const D = c.W.clone().sub(c.S)
  const q = new THREE.Vector3(a, y, z)
  const t = q.clone().sub(c.S).dot(D) / D.dot(D)
  const axis = q.clone().sub(c.S.clone().add(D.clone().multiplyScalar(Math.min(1.3, Math.max(0, t))))).length()
  if (t > 0 && a > c.S.x - 0.015 && (axis < 0.085 || t > 0.95)) {
    if (c.topOn < 0.5 || c.sleeve < 0) return [-1, 0]
    return [(c.sleeve - t) * D.length(), 2]
  }
  if (y < c.ankleY + 0.012) return [c.ankleY + 0.012 - y, 4]
  let topD = -1
  if (c.topOn > 0.5 && y > c.hemY) {
    const vShape = c.neckShape > 0.5 && c.neckShape < 1.5
    const w = vShape ? 0.075 : 0.065
    const k = Math.max(0, 1 - a / w)
    const shape = vShape ? k : Math.sqrt(k)
    const e = Math.min(1, Math.max(0, (z - (c.neck.z - 0.03)) / 0.06))
    const front = e * e * (3 - 2 * e)
    const cutY = c.neckShape > 1.5 ? c.neck.y + 0.07 : c.neck.y - 0.006 - c.neckDepth * front * shape
    topD = Math.min(cutY - y, y - c.hemY + 0.02)
    if (c.sleeve < 0) topD = Math.min(topD, Math.max(c.S.x - 0.045 - a, c.S.y - 0.075 - y))
    if (topD > -0.5) return [topD, 1]
  }
  if (y < c.waistY) return [Math.min(c.waistY - y, y - c.ankleY), 3]
  return [topD, 1]
}

export function cutToUniforms(c: CutParams): Record<string, THREE.IUniform> {
  return {
    uS: { value: c.S },
    uW: { value: c.W },
    uNeck: { value: c.neck },
    uHemY: { value: c.hemY },
    uWaistY: { value: c.waistY },
    uAnkleY: { value: c.ankleY },
    uSleeve: { value: c.sleeve },
    uNeckDepth: { value: c.neckDepth },
    uNeckShape: { value: c.neckShape },
    uTopOn: { value: c.topOn },
  }
}
