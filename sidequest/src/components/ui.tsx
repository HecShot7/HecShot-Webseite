import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import type { CompletionMethod, MissionStatus, MissionType } from '../lib/types'
import type { Difficulty } from '../game/config'

// ----------------------------------------------------------------- mission theming
export const MISSION_TYPES: Record<MissionType, { label: string; color: string; icon: string }> = {
  story: { label: 'Story Mission', color: '#A18AFF', icon: 'book' },
  relationship: { label: 'Relationship', color: '#F498C3', icon: 'heart' },
  daily: { label: 'Daily Quest', color: '#F2CE83', icon: 'sun' },
  weekly: { label: 'Weekly Challenge', color: '#FFAD76', icon: 'calendar' },
  exploration: { label: 'Exploration', color: '#80D5AF', icon: 'compass' },
  coop: { label: 'Co-op', color: '#c7a3ff', icon: 'link' },
  secret: { label: 'Secret Mission', color: '#d6d0e4', icon: 'eye' },
  random: { label: 'Random Event', color: '#ff9b8a', icon: 'dice' },
  personal: { label: 'Personal Goal', color: '#8fd9e8', icon: 'target' },
}

export const DIFFICULTY_STYLE: Record<Difficulty, { color: string; pips: number }> = {
  mini: { color: '#a7a1b5', pips: 1 },
  easy: { color: '#80D5AF', pips: 2 },
  normal: { color: '#8fd9e8', pips: 3 },
  hard: { color: '#FFAD76', pips: 4 },
  epic: { color: '#A18AFF', pips: 5 },
  legendary: { color: '#F2CE83', pips: 6 },
}

export const STATUS_LABEL: Record<MissionStatus, string> = {
  draft: 'Entwurf',
  scheduled: 'Geplant',
  available: 'Verfügbar',
  accepted: 'Angenommen',
  in_progress: 'In Bearbeitung',
  paused: 'Pausiert',
  awaiting_confirmation: 'Wartet auf Bestätigung',
  completed: 'Abgeschlossen',
  declined: 'Abgelehnt',
  expired: 'Abgelaufen',
  cancelled: 'Abgebrochen',
}

export const METHOD_LABEL: Record<CompletionMethod, { label: string; icon: string; hint: string }> = {
  self: { label: 'Selbstbestätigung', icon: 'check', hint: 'Du bestätigst selbst.' },
  checklist: { label: 'Checkliste', icon: 'list', hint: 'Alle Teilaufgaben abhaken.' },
  photo: { label: 'Foto-Nachweis', icon: 'camera', hint: 'Ein Foto als Beweis.' },
  creator: { label: 'Auftraggeber bestätigt', icon: 'user_check', hint: 'Der Auftraggeber gibt frei.' },
  gps: { label: 'GPS-Check-in', icon: 'gps', hint: 'Am Zielort einchecken.' },
  joint: { label: 'Gemeinsame Bestätigung', icon: 'link', hint: 'Alle Beteiligten bestätigen.' },
  value: { label: 'Messwert', icon: 'ruler', hint: 'Wert manuell eintragen.' },
}

export function DifficultyPips({ d, className = '' }: { d: Difficulty; className?: string }) {
  const s = DIFFICULTY_STYLE[d]
  return (
    <span className={`inline-flex items-center gap-[3px] ${className}`} aria-label={`Schwierigkeit ${d}`}>
      {Array.from({ length: 6 }, (_, i) => (
        <span
          key={i}
          className="h-2.5 w-1.5 -skew-x-12 rounded-[1px]"
          style={{ background: i < s.pips ? s.color : 'rgb(243 239 239 / .14)', boxShadow: i < s.pips ? `0 0 6px ${s.color}88` : undefined }}
        />
      ))}
    </span>
  )
}

export function TypeBadge({ type, small }: { type: MissionType; small?: boolean }) {
  const t = MISSION_TYPES[type]
  return (
    <span className={`label inline-flex items-center gap-1.5 ${small ? '!text-[0.65rem]' : ''}`} style={{ color: t.color }}>
      <Icon name={t.icon} size={small ? 12 : 14} strokeWidth={2.2} />
      {t.label}
    </span>
  )
}

export function MissionGlyph({ type, size = 44 }: { type: MissionType; size?: number }) {
  const t = MISSION_TYPES[type]
  return (
    <div
      className="grid shrink-0 place-items-center rotate-45 rounded-[10px]"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${t.color}, ${t.color}66)`, boxShadow: `0 0 18px ${t.color}55` }}
    >
      <Icon name={t.icon} size={size * 0.48} strokeWidth={2.2} className="-rotate-45 text-midnight" />
    </div>
  )
}

// ----------------------------------------------------------------- primitives
export function Sheet({ open, onClose, children, title, tall }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; tall?: boolean }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className={`absolute inset-x-0 bottom-0 mx-auto flex max-w-xl flex-col rounded-t-[28px] border-t border-white/10 bg-asphalt ${tall ? 'h-[92dvh]' : 'max-h-[88dvh]'}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => (i.offset.y > 120 || i.velocity.y > 600) && onClose()}
          >
            <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-white/20" />
            {title && (
              <div className="flex items-center justify-between px-5 pt-3">
                <h2 className="display text-2xl">{title}</h2>
                <button className="grid h-9 w-9 place-items-center rounded-full bg-white/5" onClick={onClose} aria-label="Schließen">
                  <Icon name="close" size={18} />
                </button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-[calc(var(--safe-bottom)+20px)]" onPointerDownCapture={(e) => e.stopPropagation()}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-4 py-3 text-left">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-mute">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-pink' : 'bg-white/15'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-ink shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; ariaLabel: string }) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex gap-1 rounded-2xl bg-black/30 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative flex-1 rounded-xl px-2 py-2 font-cond text-sm font-semibold uppercase tracking-wider transition ${value === o.value ? 'text-midnight' : 'text-mute'}`}
        >
          {value === o.value && <motion.span layoutId={`seg-${ariaLabel}`} className="absolute inset-0 rounded-xl bg-ink" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Bar({ value, color = 'var(--color-gold)', className = '', height = 6 }: { value: number; color?: string; className?: string; height?: number }) {
  return (
    <div className={`overflow-hidden rounded-full bg-white/10 ${className}`} style={{ height }}>
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color, boxShadow: `0 0 10px ${color}`, transition: 'width .8s cubic-bezier(.2,.8,.2,1)' }}
      />
    </div>
  )
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-4 grid h-16 w-16 rotate-45 place-items-center rounded-2xl border border-white/10 bg-white/5">
        <Icon name={icon} size={28} className="-rotate-45 text-mute" />
      </div>
      <h3 className="display text-2xl">{title}</h3>
      <p className="mt-2 max-w-xs text-sm text-mute">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Spinner({ size = 22 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-2 border-white/20 border-t-pink"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Lädt"
    />
  )
}

export function Header({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3 px-5">
      <div>
        {kicker && <div className="label mb-1 !text-pink">{kicker}</div>}
        <h1 className="display text-[2.6rem] leading-none">{title}</h1>
      </div>
      {right}
    </div>
  )
}

export function Rewards({ xp, credits, bond, compact }: { xp: number; credits: number; bond?: number; compact?: boolean }) {
  const cls = compact ? 'text-sm' : 'text-base'
  return (
    <div className={`flex items-center gap-3 font-cond font-bold tracking-wide ${cls}`}>
      <span className="flex items-center gap-1 text-gold">
        <Icon name="xp" size={compact ? 14 : 16} strokeWidth={2.2} />
        {xp} XP
      </span>
      <span className="flex items-center gap-1 text-sunset">
        <Icon name="coin" size={compact ? 14 : 16} strokeWidth={2.2} />
        {credits}
      </span>
      {!!bond && (
        <span className="flex items-center gap-1 text-pink">
          <Icon name="bond" size={compact ? 14 : 16} strokeWidth={2.2} />
          {bond}
        </span>
      )}
    </div>
  )
}

/** Simple promise-based confirm sheet */
export function useConfirm() {
  const [state, setState] = useState<{ title: string; text: string; confirm: string; danger?: boolean; resolve: (v: boolean) => void } | null>(null)
  const ask = (title: string, text: string, confirm = 'Bestätigen', danger = false) =>
    new Promise<boolean>((resolve) => setState({ title, text, confirm, danger, resolve }))
  const close = (v: boolean) => {
    state?.resolve(v)
    setState(null)
  }
  const node = (
    <Sheet open={!!state} onClose={() => close(false)} title={state?.title}>
      <p className="text-mute">{state?.text}</p>
      <div className="mt-6 flex gap-3">
        <button className="btn btn-ghost flex-1" onClick={() => close(false)}>
          Abbrechen
        </button>
        <button className={`btn flex-1 ${state?.danger ? 'bg-danger text-midnight' : 'btn-primary'}`} onClick={() => close(true)}>
          {state?.confirm}
        </button>
      </div>
    </Sheet>
  )
  return { ask, node }
}

/** Thumbnail of a local file; releases its object URL again. */
export function FilePreview({ file, className }: { file: Blob; className?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return url ? <img src={url} alt="" className={className} /> : null
}
