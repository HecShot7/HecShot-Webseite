import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Backend } from './backend/types'
import { DemoBackend } from './backend/demo'
import { supabaseConfigured } from './backend/config'
import type { GameNotification, Mission, Assignment, RewardResult, Snapshot, NotificationPrefKey } from './types'
import { configureFeedback, sfx } from './sfx'
import { inQuietHours } from './format'
import { navigate } from './router'
import { duoProgress, levelForXp } from '../game/rules'
import type { GameConfig } from '../game/config'
import type { UnlockProgress } from '../game/wardrobe'

export type Mode = 'demo' | 'supabase'
type Phase = 'boot' | 'auth' | 'loading' | 'ready'

export interface Toast {
  id: string
  title: string
  body?: string
  tone: 'info' | 'success' | 'error' | 'mission' | 'message' | 'level'
  action?: () => void
}

interface GameCtx {
  mode: Mode | null
  phase: Phase
  backend: Backend | null
  snap: Snapshot | null
  online: boolean
  loadError: string | null
  toasts: Toast[]
  rewards: RewardResult[]
  chooseMode(mode: Mode): Promise<void>
  leaveMode(): Promise<void>
  refresh(): Promise<void>
  /** runs a backend action with error toast + refresh. Returns undefined on failure. */
  act<T>(fn: (b: Backend) => Promise<T>, opts?: { success?: string; silent?: boolean }): Promise<T | undefined>
  toast(t: Omit<Toast, 'id'>): void
  dismissToast(id: string): void
  showReward(r: RewardResult): void
  popReward(): void
  openConversationId: string | null
  setOpenConversationId(id: string | null): void
}

const Ctx = createContext<GameCtx | null>(null)
const MODE_KEY = 'sq-mode'

const prefFor = (n: GameNotification): NotificationPrefKey | null => {
  switch (n.type) {
    case 'mission_new':
      return 'mission_new'
    case 'mission_update':
      return 'mission_update'
    case 'level_up':
      return 'level_up'
    case 'connection_request':
    case 'connection_accepted':
      return 'connection'
    case 'duo_level':
      return 'duo_level'
    case 'achievement':
      return 'achievement'
    default:
      return null
  }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode | null>(() => {
    const m = localStorage.getItem(MODE_KEY) as Mode | null
    if (m === 'supabase' && !supabaseConfigured()) return null
    return m
  })
  const [phase, setPhase] = useState<Phase>('boot')
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [rewards, setRewards] = useState<RewardResult[]>([])
  const [openConversationId, setOpenConversationId] = useState<string | null>(null)
  const backendRef = useRef<Backend | null>(null)
  const seen = useRef<Set<string> | null>(null)
  const seenFor = useRef<string | null>(null)
  const shownRewards = useRef(new Set<string>())
  const refreshTimer = useRef<number | undefined>(undefined)
  const openConvRef = useRef<string | null>(null)
  openConvRef.current = openConversationId

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).slice(2)
    setToasts((ts) => [...ts.slice(-2), { ...t, id }])
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.tone === 'error' ? 5200 : 4200)
  }, [])
  const dismissToast = useCallback((id: string) => setToasts((ts) => ts.filter((x) => x.id !== id)), [])

  /** compare new snapshot with what we have seen: toasts for news, overlays for completions */
  const digest = useCallback(
    (s: Snapshot) => {
      const b = backendRef.current
      configureFeedback({ sound: s.settings.sound, haptics: s.settings.haptics })
      document.documentElement.classList.toggle('reduce-motion', s.settings.reducedMotion)
      const ids = [...s.notifications.map((n) => n.id), ...s.conversations.flatMap((c) => c.messages.map((m) => m.id))]
      if (!seen.current || seenFor.current !== s.me.id) {
        // first load or a different player (demo switch): don't replay history as toasts
        seen.current = new Set(ids)
        seenFor.current = s.me.id
      } else {
        const quiet = !s.settings.notificationsEnabled || inQuietHours(s.settings.quietStart, s.settings.quietEnd)
        for (const n of s.notifications) {
          if (seen.current.has(n.id)) continue
          seen.current.add(n.id)
          const pref = prefFor(n)
          if (!pref || quiet || !s.settings.notificationPrefs[pref]) continue
          const tone = n.type === 'mission_new' ? 'mission' : n.type === 'level_up' || n.type === 'duo_level' || n.type === 'achievement' ? 'level' : 'info'
          if (n.type === 'level_up') continue // shown inside the Mission Complete screen
          if (tone === 'mission') sfx.mission()
          else sfx.message()
          toast({
            title: n.title,
            body: n.body,
            tone,
            action: () => {
              const mid = n.payload.mission_id as string | undefined
              if (mid) navigate(`mission/${mid}`)
              else if (n.type.startsWith('connection') || n.type === 'duo_level') navigate('crew')
              else if (n.type === 'achievement') navigate('erfolge')
            },
          })
        }
        for (const c of s.conversations) {
          for (const m of c.messages) {
            if (seen.current.has(m.id)) continue
            seen.current.add(m.id)
            if (m.senderId === s.me.id || m.kind === 'mission' || m.kind === 'system') continue
            if (openConvRef.current === c.id) continue
            if (quiet || !s.settings.notificationPrefs.message) continue
            sfx.message()
            const who = m.senderId ? s.profiles[m.senderId]?.playerName ?? 'Nachricht' : 'System'
            toast({
              title: `Incoming Message · ${who}`,
              body: m.kind === 'image' ? '📷 Foto' : m.kind === 'location' ? '📍 Standort' : m.body,
              tone: 'message',
              action: () => navigate(`chat/${c.id}`),
            })
          }
        }
      }
      // cinematic overlays for completed missions (also when the creator confirmed remotely)
      const pending = s.notifications.filter((n) => n.type === 'mission_complete' && !n.readAt && !shownRewards.current.has(n.id))
      if (pending.length) {
        pending.reverse().forEach((n) => shownRewards.current.add(n.id))
        setRewards((r) => [...r, ...pending.map((n) => n.payload as unknown as RewardResult)])
        const levelUps = s.notifications.filter((n) => n.type === 'level_up' && !n.readAt).map((n) => n.id)
        void b?.markNotificationsRead([...pending.map((n) => n.id), ...levelUps])
      }
    },
    [toast],
  )

  const refresh = useCallback(async () => {
    const b = backendRef.current
    if (!b) return
    try {
      const s = await b.load()
      setSnap(s)
      setLoadError(null)
      digest(s)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e))
    }
  }, [digest])

  const scheduleRefresh = useCallback(() => {
    window.clearTimeout(refreshTimer.current)
    refreshTimer.current = window.setTimeout(() => void refresh(), 180)
  }, [refresh])

  // boot / mode switch
  useEffect(() => {
    let unsub: (() => void) | undefined
    let cancelled = false
    seen.current = null
    shownRewards.current = new Set()
    setSnap(null)
    if (!mode) {
      backendRef.current = null
      setPhase('boot')
      return
    }
    ;(async () => {
      setPhase('loading')
      // the Supabase client is only downloaded when someone actually plays online
      const b: Backend = mode === 'demo' ? new DemoBackend() : new (await import('./backend/supabase')).SupabaseBackend()
      if (cancelled) return
      backendRef.current = b
      if (b instanceof DemoBackend) b.start()
      const id = await b.currentUserId().catch(() => null)
      if (cancelled) return
      if (!id) {
        setPhase('auth')
        return
      }
      await refresh()
      if (cancelled) return
      unsub = b.subscribe(scheduleRefresh)
      setPhase('ready')
    })()
    return () => {
      cancelled = true
      unsub?.()
    }
  }, [mode, refresh, scheduleRefresh])

  // connectivity + resume
  useEffect(() => {
    const on = () => {
      setOnline(true)
      scheduleRefresh()
    }
    const off = () => setOnline(false)
    const vis = () => document.visibilityState === 'visible' && scheduleRefresh()
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    document.addEventListener('visibilitychange', vis)
    const poll = window.setInterval(() => document.visibilityState === 'visible' && scheduleRefresh(), 60000)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      document.removeEventListener('visibilitychange', vis)
      window.clearInterval(poll)
    }
  }, [scheduleRefresh])

  const chooseMode = useCallback(async (m: Mode) => {
    localStorage.setItem(MODE_KEY, m)
    setMode(m)
  }, [])

  const leaveMode = useCallback(async () => {
    await backendRef.current?.signOut().catch(() => undefined)
    localStorage.removeItem(MODE_KEY)
    setMode(null)
    navigate('world', { replace: true })
  }, [])

  const act = useCallback(
    async <T,>(fn: (b: Backend) => Promise<T>, opts: { success?: string; silent?: boolean } = {}) => {
      const b = backendRef.current
      if (!b) return undefined
      try {
        const r = await fn(b)
        if (opts.success) toast({ title: opts.success, tone: 'success' })
        await refresh()
        // void actions report success as `true`, failures as `undefined`
        return (r === undefined ? true : r) as T
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        if (!opts.silent) {
          sfx.error()
          toast({ title: navigator.onLine ? msg : 'Keine Verbindung – bitte später erneut versuchen', tone: 'error' })
        }
        return undefined
      }
    },
    [refresh, toast],
  )

  const value = useMemo<GameCtx>(
    () => ({
      mode,
      phase,
      backend: backendRef.current,
      snap,
      online,
      loadError,
      toasts,
      rewards,
      chooseMode,
      leaveMode,
      refresh: async () => {
        const b = backendRef.current
        if (b && phase !== 'ready') {
          await refresh()
          b.subscribe(scheduleRefresh)
          setPhase('ready')
        } else await refresh()
      },
      act,
      toast,
      dismissToast,
      showReward: (r) => setRewards((x) => [...x, r]),
      popReward: () => setRewards((x) => x.slice(1)),
      openConversationId,
      setOpenConversationId,
    }),
    [mode, phase, snap, online, loadError, toasts, rewards, chooseMode, leaveMode, refresh, act, toast, dismissToast, scheduleRefresh, openConversationId],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useGame() {
  const c = useContext(Ctx)
  if (!c) throw new Error('GameProvider fehlt')
  return c
}

/** the snapshot – only use below the "ready" gate */
export function useSnap() {
  const { snap } = useGame()
  if (!snap) throw new Error('Snapshot noch nicht geladen')
  return snap
}

// ---------------------------------------------------------------- selectors
export function myAssignment(m: Mission, me: string): Assignment | undefined {
  return m.assignments.find((a) => a.assigneeId === me)
}

export const OPEN_STATES = new Set(['available', 'accepted', 'in_progress', 'paused', 'awaiting_confirmation', 'scheduled'])

export function unreadCount(s: Snapshot) {
  return s.conversations.reduce(
    (sum, c) => sum + c.messages.filter((m) => m.senderId && m.senderId !== s.me.id && (!c.lastReadAt || m.createdAt > c.lastReadAt)).length,
    0,
  )
}

export function inviteCount(s: Snapshot) {
  return s.missions.filter((m) => m.creatorId !== s.me.id && myAssignment(m, s.me.id)?.status === 'available').length
}

export function pendingConfirmations(s: Snapshot) {
  return s.missions.filter((m) => m.creatorId === s.me.id && m.completionMethod !== 'joint').flatMap((m) =>
    m.assignments.filter((a) => a.status === 'awaiting_confirmation' && a.assigneeId !== s.me.id).map((a) => ({ mission: m, assignment: a })),
  )
}

export function friendsOf(s: Snapshot) {
  return s.connections.filter((c) => c.status === 'accepted').map((c) => ({ connection: c, profile: s.profiles[c.otherId] })).filter((x) => x.profile)
}

/** what the wardrobe unlocks depend on: player level, completed missions, best duo level */
export function unlockProgressOf(s: Snapshot, cfg?: GameConfig): UnlockProgress {
  const duo = Math.max(0, ...s.connections.filter((c) => c.status === 'accepted').map((c) => duoProgress(c.bondPoints, cfg).level))
  return { level: levelForXp(s.me.xpTotal, cfg), missions: s.me.missionsCompleted, duo }
}
