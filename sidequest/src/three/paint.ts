/**
 * Canvas painters for the 3D character: clothing prints and arm tattoos.
 */
import { INK, mix } from '../components/avatar/color'

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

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
export function paintArm(skin: string | null, tattoo: string, color?: string) {
  const [c, ctx] = canvas(256, 256)
  if (skin) {
    ctx.fillStyle = skin
    ctx.fillRect(0, 0, 256, 256)
  }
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
