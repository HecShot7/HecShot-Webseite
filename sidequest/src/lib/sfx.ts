import { prefs } from './prefs'
/**
 * Original sound effects, synthesised live with the Web Audio API (no audio files).
 * Sound and haptics are opt-out in the settings.
 */
let ctx: AudioContext | null = null
let soundOn = true
let hapticsOn = true

export function configureFeedback(opts: { sound: boolean; haptics: boolean }) {
  soundOn = opts.sound
  hapticsOn = opts.haptics
}

function ac() {
  if (!soundOn) return null
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, slideTo?: number) {
  const c = ac()
  if (!c) return
  const t = c.currentTime + start
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * prefs().volume), t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.05)
}

function vibrate(pattern: number | number[]) {
  if (hapticsOn && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern)
    } catch {
      /* not supported */
    }
  }
}

export const sfx = {
  tap() {
    tone(880, 0, 0.05, 'triangle', 0.05)
    vibrate(8)
  },
  nav() {
    tone(520, 0, 0.07, 'triangle', 0.06, 780)
    vibrate(6)
  },
  open() {
    tone(330, 0, 0.12, 'sine', 0.07, 660)
  },
  message() {
    tone(1046, 0, 0.09, 'sine', 0.08)
    tone(1568, 0.08, 0.14, 'sine', 0.07)
    vibrate([12, 40, 12])
  },
  mission() {
    tone(392, 0, 0.12, 'square', 0.04)
    tone(523, 0.1, 0.12, 'square', 0.04)
    tone(784, 0.2, 0.25, 'triangle', 0.07)
    vibrate([20, 60, 20])
  },
  check() {
    tone(660, 0, 0.06, 'triangle', 0.06)
    tone(990, 0.05, 0.1, 'triangle', 0.06)
    vibrate(14)
  },
  error() {
    tone(180, 0, 0.18, 'sawtooth', 0.05, 120)
    vibrate([30, 40, 30])
  },
  complete() {
    // rising synthwave arpeggio + bass hit
    const notes = [261.6, 329.6, 392, 523.3, 659.3, 784]
    notes.forEach((f, i) => tone(f, i * 0.075, 0.28, 'sawtooth', 0.045))
    tone(65.4, 0, 0.6, 'sine', 0.22, 40)
    tone(1046.5, 0.5, 0.7, 'triangle', 0.06)
    vibrate([40, 50, 40, 50, 120])
  },
  levelUp() {
    const notes = [523.3, 659.3, 784, 1046.5]
    notes.forEach((f, i) => tone(f, 0.9 + i * 0.11, 0.4, 'square', 0.04))
    tone(1568, 1.35, 0.9, 'triangle', 0.06)
    vibrate([0, 900, 60, 40, 60, 40, 200])
  },
  coin() {
    tone(1318, 0, 0.06, 'square', 0.035)
    tone(1760, 0.05, 0.12, 'square', 0.035)
  },
}
