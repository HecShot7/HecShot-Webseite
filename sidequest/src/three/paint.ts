/**
 * Canvas painters for the 3D character: face skin (make-up, marks, stubble,
 * short hair), hair/beard masks, clothing prints and arm tattoos.
 *
 * Head textures use the UV layout of THREE.SphereGeometry (equirectangular):
 * u = phi / 2π with the face (+z) at u = 0.25, v from the top. Features are
 * placed with front-view coordinates (x right, y up, on the unit sphere).
 */
import { INK, mix } from '../components/avatar/color'

export const HEAD_W = 1024
export const HEAD_H = 512

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

/** front-view unit coordinates → head texture pixels (and the horizontal stretch there) */
export function headPx(x: number, y: number, back = false) {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)) * (back ? -1 : 1)
  const theta = Math.acos(Math.max(-1, Math.min(1, y)))
  let phi = Math.atan2(z, -x)
  if (phi < 0) phi += Math.PI * 2
  return { px: (phi / (Math.PI * 2)) * HEAD_W, py: (theta / Math.PI) * HEAD_H, sx: 1 / Math.max(0.2, Math.sin(theta)) }
}

/** angular radius (unit-sphere units) → pixels */
const R = HEAD_H / Math.PI

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1, soft = false) {
  const p = headPx(x, y)
  ctx.save()
  ctx.translate(p.px, p.py)
  ctx.scale(p.sx, 1)
  ctx.globalAlpha = alpha
  if (soft) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * R)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
  } else ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(0, 0, r * R, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function stroke(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, color: string, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = width * R
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  pts.forEach(([x, y], i) => {
    const p = headPx(x, y)
    if (i) ctx.lineTo(p.px, p.py)
    else ctx.moveTo(p.px, p.py)
  })
  ctx.stroke()
  ctx.restore()
}

/** deterministic pseudo random (same look on every render) */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/** polar angle (0 = top) of the hairline for a given azimuth; front = low value */
export function hairline(phi: number, style: 'hair' | 'buzz') {
  const front = Math.cos(phi - Math.PI / 2) // 1 at the face, -1 at the back
  const side = 1 - Math.abs(front)
  const th = style === 'buzz' ? 0.33 : 0.3
  // front hairline, temples a bit lower, down to the ears at the sides, nape at the back
  return Math.PI * (front > 0 ? th + (1 - front) * 0.17 + side * 0.02 : 0.52 + -front * 0.12)
}

function hairRegion(ctx: CanvasRenderingContext2D, color: string, alpha: number, style: 'hair' | 'buzz', lift = 0) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let i = 0; i <= 128; i++) {
    const u = i / 128
    const th = hairline(u * Math.PI * 2, style) - lift
    ctx.lineTo(u * HEAD_W, (th / Math.PI) * HEAD_H)
  }
  ctx.lineTo(HEAD_W, 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export interface FacePaint {
  skin: string
  hair: string
  hairStyle: string
  beard: string
  makeup: string
  makeupColor?: string
  marks: string
  marksColor?: string
  eyeX: number
  eyeY: number
}

/** the head's colour texture */
export function paintFace(f: FacePaint) {
  const [c, ctx] = canvas(HEAD_W, HEAD_H)
  ctx.fillStyle = f.skin
  ctx.fillRect(0, 0, HEAD_W, HEAD_H)
  const shade = mix(f.skin, '#7A3E4E', 0.18)
  // soft warmth on cheeks, nose and ears – makes the toon skin read as skin
  blob(ctx, 0.42, -0.25, 0.22, mix(f.skin, '#E86A7A', 0.25), 0.55, true)
  blob(ctx, -0.42, -0.25, 0.22, mix(f.skin, '#E86A7A', 0.25), 0.55, true)
  blob(ctx, 0, -0.62, 0.2, shade, 0.25, true)

  // ---- short hair painted on the scalp
  const shortHair = ['hair-buzz', 'hair-fade', 'hair-mohawk', 'hair-undercut']
  if (shortHair.includes(f.hairStyle)) hairRegion(ctx, mix(f.hair, f.skin, 0.35), f.hairStyle === 'hair-fade' ? 0.55 : 0.85, 'buzz')
  if (f.hairStyle === 'hair-fade') hairRegion(ctx, mix(f.hair, f.skin, 0.2), 0.8, 'buzz', 0.22)

  // ---- stubble (and the shadow under every beard)
  if (f.beard !== 'beard-none') {
    const r = rng(7)
    ctx.save()
    const col = mix(f.hair, f.skin, 0.45)
    for (let i = 0; i < 2600; i++) {
      const x = (r() * 2 - 1) * 0.85
      const y = -0.25 - r() * 0.75
      if (x * x + y * y > 0.98) continue
      // keep lips and the area right under the nose clear
      if (Math.abs(x) < 0.22 && y > -0.62 && y < -0.32) continue
      if (y > -0.4 && Math.abs(x) > 0.15 && Math.abs(x) < 0.6 && y > -0.45 + Math.abs(x) * 0.1) continue
      blob(ctx, x, y, 0.006 + r() * 0.006, col, 0.55)
    }
    ctx.restore()
  }

  // ---- marks
  const ex = f.eyeX, ey = f.eyeY
  const r = rng(11)
  switch (f.marks) {
    case 'mark-freckles':
      for (let i = 0; i < 44; i++) {
        const side = i % 2 ? 1 : -1
        blob(ctx, side * (0.1 + r() * 0.42), -0.12 - r() * 0.22, 0.008 + r() * 0.007, mix(f.skin, '#5A3020', 0.5), 0.8)
      }
      break
    case 'mark-mole':
      blob(ctx, 0.3, -0.5, 0.017, '#3A2418')
      break
    case 'mark-plaster':
      stroke(ctx, [[-0.5, -0.2], [-0.3, -0.12]], 0.075, '#E8C9A0')
      stroke(ctx, [[-0.45, -0.18], [-0.35, -0.14]], 0.03, '#D3AF84')
      break
    case 'mark-scar':
      stroke(ctx, [[0.5, -0.1], [0.38, -0.3]], 0.018, mix(f.skin, '#B0525E', 0.55))
      break
    case 'mark-eyescar':
      stroke(ctx, [[ex + 0.05, ey + 0.3], [ex - 0.03, ey - 0.3]], 0.02, mix(f.skin, '#B0525E', 0.55))
      break
    case 'mark-tear':
      blob(ctx, ex - 0.02, ey - 0.24, 0.018, INK)
      blob(ctx, ex - 0.02, ey - 0.21, 0.01, INK)
      break
    case 'mark-star': {
      const p = headPx(ex + 0.08, ey - 0.26)
      ctx.save()
      ctx.translate(p.px, p.py)
      ctx.scale(p.sx, 1)
      ctx.fillStyle = f.marksColor ?? '#F498C3'
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2
        const rr = (i % 2 ? 0.02 : 0.05) * R
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
      }
      ctx.fill()
      ctx.restore()
      break
    }
  }

  // ---- make-up on the skin (lids and lips are separate meshes)
  const mc = f.makeupColor
  switch (f.makeup) {
    case 'mk-blush':
      blob(ctx, 0.45, -0.22, 0.16, mc ?? '#F07A8A', 0.7, true)
      blob(ctx, -0.45, -0.22, 0.16, mc ?? '#F07A8A', 0.7, true)
      break
    case 'mk-smokey':
    case 'mk-glitter':
      for (const s of [1, -1]) blob(ctx, s * ex, ey + 0.03, 0.17, mc ?? '#3A2E48', 0.55, true)
      break
    case 'mk-war':
      stroke(ctx, [[-0.8, ey - 0.02], [0.8, ey - 0.02]], 0.12, mc ?? INK, 0.9)
      break
    case 'mk-neon':
      for (const s of [1, -1]) stroke(ctx, [[s * (ex + 0.12), ey + 0.02], [s * (ex + 0.24), ey + 0.12]], 0.018, mc ?? '#F498C3')
      break
  }
  if (f.makeup === 'mk-glitter') {
    for (let i = 0; i < 70; i++) blob(ctx, (r() * 2 - 1) * 0.6, ey - 0.05 + r() * 0.25, 0.006, '#FFF6D8', 0.9)
  }
  return c
}

/** alpha mask for the hair shell: hair colour where the scalp is covered */
export function paintHairShell(color: string, color2: string | undefined, style: string) {
  const [c, ctx] = canvas(HEAD_W, HEAD_H)
  if (color2) {
    const g = ctx.createLinearGradient(0, 0, 0, HEAD_H * 0.7)
    g.addColorStop(0, color)
    g.addColorStop(1, color2)
    ctx.fillStyle = g
  }
  const fill = color2 ? (ctx.fillStyle as CanvasGradient) : color
  ctx.save()
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let i = 0; i <= 128; i++) {
    const u = i / 128
    const phi = u * Math.PI * 2
    let th = hairline(phi, 'hair')
    const front = Math.cos(phi - Math.PI / 2)
    if (style === 'hair-side' && front > 0.3 && Math.sin(phi - Math.PI / 2) > 0) th -= 0.05 // parting
    if (style === 'hair-long' || style === 'hair-bob' || style === 'hair-braids' || style === 'hair-dreads') th += front < 0 ? 0.2 : front < 0.7 ? 0.1 : 0
    ctx.lineTo(u * HEAD_W, (th / Math.PI) * HEAD_H)
  }
  ctx.lineTo(HEAD_W, 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // strands: subtle darker combing lines
  const r = rng(3)
  ctx.save()
  ctx.strokeStyle = mix(color, INK, 0.25)
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 2
  for (let i = 0; i < 160; i++) {
    const x = r() * HEAD_W
    const y = r() * HEAD_H * 0.45
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + (r() - 0.5) * 20, y + 18 + r() * 30)
    ctx.stroke()
  }
  ctx.restore()
  return c
}

/** alpha mask for beards (drawn on a slightly larger copy of the head) */
export function paintBeard(color: string, beard: string) {
  const [c, ctx] = canvas(HEAD_W, HEAD_H)
  const moustache: [number, number][] = [[-0.3, -0.47], [-0.15, -0.38], [0, -0.39], [0.15, -0.38], [0.3, -0.47]]
  if (beard === 'beard-moustache' || beard === 'beard-goatee' || beard === 'beard-full') stroke(ctx, moustache, 0.075, color)
  if (beard === 'beard-goatee') {
    stroke(ctx, [[-0.2, -0.47], [-0.22, -0.7], [0, -0.82], [0.22, -0.7], [0.2, -0.47]], 0.07, color)
    blob(ctx, 0, -0.72, 0.13, color)
  }
  if (beard === 'beard-full') {
    ctx.save()
    ctx.fillStyle = color
    ctx.beginPath()
    const pts: [number, number][] = []
    for (let i = 0; i <= 40; i++) {
      const a = Math.PI * (i / 40)
      pts.push([Math.cos(a) * 0.93, -0.15 - Math.sin(a) * 0.85])
    }
    pts.forEach(([x, y], i) => {
      const p = headPx(Math.max(-0.97, Math.min(0.97, x)), y)
      if (i) ctx.lineTo(p.px, p.py)
      else ctx.moveTo(p.px, p.py)
    })
    ctx.closePath()
    ctx.fill()
    // cut out the lips
    ctx.globalCompositeOperation = 'destination-out'
    stroke(ctx, [[-0.15, -0.53], [0, -0.55], [0.15, -0.53]], 0.07, '#000')
    ctx.restore()
    // sideburns towards the hair
    for (const s of [1, -1]) stroke(ctx, [[s * 0.9, 0.12], [s * 0.93, -0.2]], 0.12, color)
  }
  return c
}

// ---------------------------------------------------------------- clothing
export const TOP_W = 512
export const TOP_H = 512

/** torso print. u: 0 = back, 0.5 = front; v: 0 = collar, 1 = hem */
export function paintTop(id: string, c1: string, c2: string, skin: string) {
  const [c, ctx] = canvas(TOP_W, TOP_H)
  const W = TOP_W, H = TOP_H
  const front = W / 2
  ctx.fillStyle = c1
  ctx.fillRect(0, 0, W, H)
  const r = rng(id.length * 97 + 5)
  const dark = mix(c1, INK, 0.3)
  const vNeck = (color: string, depth: number, width: number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(front - width, 0)
    ctx.lineTo(front, H * depth)
    ctx.lineTo(front + width, 0)
    ctx.fill()
  }
  const lapels = (inner: string, depth = 0.55) => {
    vNeck(inner, depth, W * 0.09)
    ctx.strokeStyle = dark
    ctx.lineWidth = 5
    for (const s of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(front + s * W * 0.1, 0)
      ctx.lineTo(front + s * W * 0.01, H * depth)
      ctx.lineTo(front + s * W * 0.012, H)
      ctx.stroke()
    }
  }
  switch (id) {
    case 'top-jacket':
    case 'top-leather':
    case 'top-denim':
      if (id === 'top-denim') {
        for (let i = 0; i < 2500; i++) {
          ctx.fillStyle = r() > 0.5 ? mix(c1, '#FFFFFF', 0.12) : mix(c1, INK, 0.15)
          ctx.fillRect(r() * W, r() * H, 2, 6)
        }
      }
      lapels(id === 'top-denim' ? '#F3EFEF' : c2, 0.6)
      // zip/pocket seams
      ctx.strokeStyle = dark
      ctx.lineWidth = 3
      for (const s of [-1, 1]) ctx.strokeRect(front + s * W * 0.07 - (s < 0 ? W * 0.06 : 0), H * 0.62, W * 0.06, H * 0.12)
      break
    case 'top-bomber':
      ctx.fillStyle = c2
      ctx.fillRect(0, H * 0.9, W, H * 0.1)
      ctx.fillRect(0, 0, W, H * 0.05)
      ctx.fillStyle = '#C9D3E6'
      ctx.fillRect(front - 3, 0, 6, H)
      break
    case 'top-hoodie':
      ctx.fillStyle = mix(c1, INK, 0.12)
      ctx.beginPath()
      ctx.roundRect(front - W * 0.11, H * 0.6, W * 0.22, H * 0.22, 18)
      ctx.fill()
      ctx.strokeStyle = '#F3EFEF'
      ctx.lineWidth = 5
      for (const s of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(front + s * W * 0.03, H * 0.02)
        ctx.lineTo(front + s * W * 0.035, H * 0.3)
        ctx.stroke()
      }
      break
    case 'top-tank': {
      // skin above the neckline and around the arm holes, straps over the shoulders
      ctx.fillStyle = skin
      ctx.fillRect(0, 0, W, H * 0.16)
      ctx.beginPath()
      ctx.ellipse(front, 0, W * 0.13, H * 0.26, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = c1
      for (const u of [0.11, 0.37, 0.63, 0.89]) ctx.fillRect(u * W - W * 0.03, 0, W * 0.06, H * 0.17)
      break
    }
    case 'top-shirt':
    case 'top-hawaii':
      if (id === 'top-hawaii') {
        for (let i = 0; i < 46; i++) {
          ctx.save()
          ctx.translate(r() * W, r() * H)
          ctx.rotate(r() * Math.PI)
          ctx.fillStyle = i % 3 ? c2 : '#F3EFEF'
          ctx.beginPath()
          ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
      } else {
        for (let i = 0; i < 300; i++) {
          ctx.fillStyle = c2
          ctx.globalAlpha = 0.6
          ctx.beginPath()
          ctx.arc(r() * W, r() * H, 3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
      vNeck(skin, 0.16, W * 0.05)
      ctx.fillStyle = '#F3EFEF'
      for (let i = 0; i < 5; i++) {
        ctx.beginPath()
        ctx.arc(front, H * (0.22 + i * 0.15), 5, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    case 'top-tee': {
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.arc(front, H * 0.38, W * 0.08, Math.PI, 0)
      ctx.fill()
      ctx.fillStyle = c1
      for (let i = 0; i < 3; i++) ctx.fillRect(front - W * 0.09, H * (0.31 + i * 0.025), W * 0.18, 4)
      ctx.fillStyle = '#F498C3'
      ctx.fillRect(front - W * 0.1, H * 0.39, W * 0.2, 6)
      break
    }
    case 'top-track':
      ctx.fillStyle = c2
      for (const u of [0.25, 0.75]) ctx.fillRect(u * W - 8, 0, 16, H)
      ctx.fillStyle = '#C9D3E6'
      ctx.fillRect(front - 3, 0, 6, H)
      break
    case 'top-racer':
      ctx.fillStyle = c2
      for (const s of [-1, 1]) ctx.fillRect(front + s * W * 0.05 - (s < 0 ? 18 : 0), 0, 18, H)
      ctx.fillStyle = '#F3EFEF'
      ctx.beginPath()
      ctx.arc(front + W * 0.13, H * 0.3, 16, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'top-suit':
    case 'top-gold':
      if (id === 'top-gold') {
        const g = ctx.createLinearGradient(0, 0, W, H)
        g.addColorStop(0, c1)
        g.addColorStop(0.5, '#FFF0C2')
        g.addColorStop(1, c2)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }
      lapels('#F3EFEF', 0.5)
      ctx.fillStyle = id === 'top-suit' ? c2 : INK
      ctx.beginPath()
      ctx.moveTo(front - 7, H * 0.05)
      ctx.lineTo(front + 7, H * 0.05)
      ctx.lineTo(front + 10, H * 0.42)
      ctx.lineTo(front, H * 0.48)
      ctx.lineTo(front - 10, H * 0.42)
      ctx.fill()
      break
    case 'top-crew':
    case 'top-mvp':
      ctx.fillStyle = c2
      ctx.fillRect(0, 0, W, H * 0.07)
      for (const u of [0.25, 0.75]) ctx.fillRect(u * W - 10, 0, 20, H * 0.25)
      ctx.font = `900 ${H * 0.2}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(id === 'top-mvp' ? '★' : '7', front, H * 0.42)
      ctx.fillText(id === 'top-mvp' ? '★' : '7', 0, H * 0.42)
      ctx.fillText(id === 'top-mvp' ? '★' : '7', W, H * 0.42)
      break
    case 'top-turtle':
      ctx.strokeStyle = c2
      ctx.globalAlpha = 0.5
      ctx.lineWidth = 3
      for (let x = 0; x < W; x += 10) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, H)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      break
    case 'top-vest':
      ctx.fillStyle = c2
      ctx.fillRect(0, 0, W, H * 0.05)
      vNeck(c2, 0.5, W * 0.1)
      ctx.fillStyle = INK
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(front + W * 0.015, H * (0.58 + i * 0.12), 5, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    case 'top-puffer':
      ctx.strokeStyle = mix(c1, INK, 0.35)
      ctx.lineWidth = 5
      for (let i = 1; i < 7; i++) {
        ctx.beginPath()
        ctx.moveTo(0, (H * i) / 7)
        ctx.lineTo(W, (H * i) / 7)
        ctx.stroke()
      }
      ctx.fillStyle = '#C9D3E6'
      ctx.fillRect(front - 3, 0, 6, H)
      break
    case 'top-kimono':
      for (let i = 0; i < 40; i++) {
        const x = r() * W, y = r() * H
        ctx.fillStyle = c2
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2
          ctx.beginPath()
          ctx.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 7, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#F2CE83'
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.strokeStyle = c2
      ctx.lineWidth = 16
      ctx.beginPath()
      ctx.moveTo(front - W * 0.1, 0)
      ctx.lineTo(front + W * 0.06, H * 0.6)
      ctx.stroke()
      ctx.fillStyle = c2
      ctx.fillRect(0, H * 0.6, W, H * 0.08)
      break
  }
  return c
}

/** arm skin with a tattoo on the outer sides (u 0.25 / 0.75) */
export function paintArm(skin: string, tattoo: string, color?: string) {
  const [c, ctx] = canvas(256, 256)
  ctx.fillStyle = skin
  ctx.fillRect(0, 0, 256, 256)
  if (tattoo === 'tat-none') return c
  const ink = color ?? mix(INK, '#3A3650', 0.4)
  const r = rng(tattoo.length * 31)
  for (const cx of [64, 192]) {
    ctx.save()
    ctx.translate(cx, 128)
    ctx.fillStyle = ink
    ctx.strokeStyle = ink
    ctx.lineWidth = 5
    switch (tattoo) {
      case 'tat-dots':
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.arc(0, -30 + i * 30, 7, 0, Math.PI * 2)
          ctx.fill()
        }
        break
      case 'tat-rose':
        ctx.fillStyle = '#4E8C5E'
        ctx.beginPath()
        ctx.ellipse(-18, 26, 16, 7, -0.6, 0, Math.PI * 2)
        ctx.ellipse(18, 26, 16, 7, 0.6, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = color ?? '#D9483B'
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2
          ctx.beginPath()
          ctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 13, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.strokeStyle = INK
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(0, 0, 8, 0, Math.PI * 1.6)
        ctx.stroke()
        break
      case 'tat-stars':
      case 'tat-crew':
        for (let k = 0; k < (tattoo === 'tat-crew' ? 1 : 3); k++) {
          const s = tattoo === 'tat-crew' ? 34 : 14 + k * 4
          ctx.save()
          ctx.translate(0, tattoo === 'tat-crew' ? 0 : -40 + k * 40)
          ctx.beginPath()
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2
            const rr = i % 2 ? s * 0.45 : s
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
          }
          ctx.closePath()
          if (tattoo === 'tat-crew') ctx.fill()
          else ctx.stroke()
          ctx.restore()
        }
        break
      case 'tat-script':
        ctx.rotate(-Math.PI / 2)
        ctx.font = 'italic 700 34px Georgia, serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('Vice', 0, 0)
        break
      case 'tat-wings':
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            ctx.beginPath()
            ctx.ellipse(s * (10 + i * 7), -10 + i * 9, 22 - i * 3, 6, s * (0.5 + i * 0.15), 0, Math.PI * 2)
            ctx.stroke()
          }
        }
        break
      case 'tat-tiger':
        ctx.fillStyle = color ?? '#FFAD76'
        for (let i = 0; i < 6; i++) {
          ctx.beginPath()
          ctx.moveTo(-26, -60 + i * 22)
          ctx.quadraticCurveTo(0, -50 + i * 22 + (r() - 0.5) * 10, 26, -64 + i * 22)
          ctx.lineTo(10, -54 + i * 22)
          ctx.fill()
        }
        break
      case 'tat-dragon':
        ctx.strokeStyle = color ?? '#80D5AF'
        ctx.lineWidth = 9
        ctx.beginPath()
        ctx.moveTo(0, -80)
        ctx.bezierCurveTo(40, -40, -40, 0, 0, 40)
        ctx.bezierCurveTo(30, 70, -10, 90, 0, 100)
        ctx.stroke()
        ctx.fillStyle = color ?? '#80D5AF'
        ctx.beginPath()
        ctx.ellipse(0, -84, 12, 9, 0, 0, Math.PI * 2)
        ctx.fill()
        break
    }
    ctx.restore()
  }
  return c
}
