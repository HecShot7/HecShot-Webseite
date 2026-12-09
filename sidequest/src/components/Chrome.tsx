import { AnimatePresence, motion } from 'motion/react'
import { inviteCount, pendingConfirmations, unreadCount, useGame, useSnap } from '../lib/store'
import { navigate } from '../lib/router'
import { Icon } from './Icon'
import { sfx } from '../lib/sfx'

export type Tab = 'world' | 'quests' | 'phone' | 'crew' | 'player'
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'world', label: 'World', icon: 'world' },
  { id: 'quests', label: 'Quests', icon: 'quests' },
  { id: 'phone', label: 'Phone', icon: 'phone' },
  { id: 'crew', label: 'Crew', icon: 'crew' },
  { id: 'player', label: 'Player', icon: 'player' },
]

export function BottomNav({ active }: { active: Tab }) {
  const s = useSnap()
  const badges: Partial<Record<Tab, number>> = {
    quests: inviteCount(s) + pendingConfirmations(s).length,
    phone: unreadCount(s),
    crew: s.connections.filter((c) => c.status === 'pending' && c.addresseeId === s.me.id).length,
  }
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/[.06] bg-midnight/80 pb-[var(--safe-bottom)] backdrop-blur-xl md:inset-x-auto md:top-1/2 md:bottom-auto md:left-4 md:-translate-y-1/2 md:rounded-[28px] md:border md:pb-0"
      aria-label="Hauptnavigation"
    >
      <ul className="mx-auto flex h-[var(--nav-h)] max-w-xl items-stretch md:h-auto md:flex-col md:py-2">
        {TABS.map((t) => {
          const on = active === t.id
          const badge = badges[t.id] ?? 0
          return (
            <li key={t.id} className="flex-1">
              <button
                onClick={() => {
                  if (!on) sfx.nav()
                  navigate(t.id)
                }}
                aria-current={on ? 'page' : undefined}
                className="relative flex h-full w-full flex-col items-center justify-center gap-1 md:h-[68px] md:w-[76px]"
              >
                {on && (
                  <motion.span
                    layoutId="nav-glow"
                    className="absolute top-1.5 h-9 w-12 rounded-2xl bg-pink/15 md:top-2.5"
                    style={{ boxShadow: '0 0 24px rgb(244 152 195 / .35)' }}
                    transition={{ type: 'spring', damping: 30, stiffness: 400 }}
                  />
                )}
                <span className="relative">
                  <Icon name={t.icon} size={24} className={on ? 'text-pink' : 'text-mute'} strokeWidth={on ? 2.1 : 1.8} />
                  {badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-sunset px-1 text-[10px] font-bold text-midnight">{badge > 9 ? '9+' : badge}</span>
                  )}
                </span>
                <span className={`relative font-cond text-[0.68rem] font-semibold tracking-[0.12em] uppercase ${on ? 'text-ink' : 'text-mute'}`}>{t.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

const TONE: Record<string, { icon: string; color: string }> = {
  info: { icon: 'bell', color: '#A18AFF' },
  success: { icon: 'check', color: '#80D5AF' },
  error: { icon: 'close', color: '#ff7a8a' },
  mission: { icon: 'quests', color: '#F498C3' },
  message: { icon: 'phone', color: '#FFAD76' },
  level: { icon: 'xp', color: '#F2CE83' },
}

export function Toasts() {
  const { toasts, dismissToast } = useGame()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-3 pt-[calc(var(--safe-top)+10px)]" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const tone = TONE[t.tone]
          return (
            <motion.button
              key={t.id}
              layout
              initial={{ y: -40, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ type: 'spring', damping: 24, stiffness: 320 }}
              onClick={() => {
                t.action?.()
                dismissToast(t.id)
              }}
              className="pointer-events-auto flex w-full max-w-md items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#1c1a26]/95 py-3 pr-4 pl-3 text-left shadow-2xl backdrop-blur"
              style={{ boxShadow: `0 10px 40px -10px ${tone.color}55` }}
            >
              <span className="grid h-10 w-10 shrink-0 rotate-45 place-items-center rounded-xl" style={{ background: `${tone.color}22`, border: `1px solid ${tone.color}66` }}>
                <Icon name={tone.icon} size={18} className="-rotate-45" style={{ color: tone.color }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="display block truncate text-lg leading-tight">{t.title}</span>
                {t.body && <span className="block truncate text-sm text-mute">{t.body}</span>}
              </span>
            </motion.button>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

export function OfflineBanner() {
  const { online, mode } = useGame()
  if (online || mode === 'demo') return null
  return (
    <div className="fixed inset-x-0 top-0 z-[55] flex justify-center pt-[calc(var(--safe-top)+4px)]">
      <span className="flex items-center gap-2 rounded-full bg-danger/90 px-3 py-1 text-xs font-semibold text-midnight">
        <Icon name="wifi_off" size={14} /> Offline – Änderungen sind erst wieder online möglich
      </span>
    </div>
  )
}
