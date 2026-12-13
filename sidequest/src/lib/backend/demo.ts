/**
 * DEMO MODE – a complete local game server running in the browser.
 * It applies the same rules as the Supabase functions (see supabase/migrations)
 * but stores everything in localStorage. Two browser tabs can play two
 * different characters; changes sync between tabs via the `storage` event.
 * Nothing here is ever sent to a server.
 */
import { DEFAULT_CONFIG, DIFFICULTIES, type Difficulty, type SkillKey } from '../../game/config'
import {
  applySelfCap,
  baseRewards,
  difficultyIndex,
  distanceM,
  duoProgress,
  gpsCheck,
  levelForXp,
  localDate,
  questState,
} from '../../game/rules'
import type {
  Assignment,
  CompletionSubmission,
  Connection,
  ConnectionType,
  Conversation,
  GameNotification,
  Goal,
  Message,
  Mission,
  MissionInput,
  NotificationType,
  Profile,
  QuestInput,
  RecurringQuest,
  RewardResult,
  SavedLocation,
  Snapshot,
  Transaction,
  UserSettings,
} from '../types'
import { GameError, type Backend, type OutgoingMessage, type ProfilePatch, type PushDevice, type StoryClaim, type CoupClaim, type SubmitResult } from './types'
import { localPush } from '../push'
import { compressImage } from '../image'
import { ACHIEVEMENT, reached, type AchievementStats } from '../../game/achievements'
import { DEFAULT_LOOK, normalizeLook } from '../../game/look'
import { ACT, actReady } from '../../game/story'
import { addDays, coupTerms, weekStart, type CoupState } from '../../game/coup'
import { canWear, DEFAULT_AVATAR, ITEM, normalizeAvatar, SLOTS, type AvatarConfig, type UnlockProgress, lockReason } from '../../game/wardrobe'

const DB_KEY = 'sq-demo-db-v1'
const PLAYER_KEY = 'sq-demo-player'
const PRESENCE_KEY = 'sq-demo-presence:'
export const DEMO_BOT_ID = 'demo-nova'
export const DEMO_BOT_CODE = 'NOVA77'

type NotificationRow = GameNotification & { userId: string }
type TxRow = Transaction & { userId: string | null; connectionId?: string; sourceId: string; sourceType: string }
type CompletionRow = { id: string; assignmentId: string; userId: string; creatorId: string; xp: number; credits: number; bond: number; capped: boolean; createdAt: string }
type QuestCompletionRow = { id: string; questId: string; userId: string; doneOn: string; value: number | null; xp: number; createdAt: string }
type MissionRow = Omit<Mission, 'assignments'>
type ConversationRow = { id: string; members: { userId: string; lastReadAt: string | null }[]; createdAt: string }

interface DB {
  version: 1
  profiles: Record<string, Profile>
  settings: Record<string, UserSettings>
  skills: Record<string, Partial<Record<SkillKey, number>>>
  connections: Omit<Connection, 'otherId'>[]
  conversations: ConversationRow[]
  messages: Message[]
  missions: MissionRow[]
  assignments: Assignment[]
  completions: CompletionRow[]
  quests: Omit<RecurringQuest, 'completions'>[]
  questCompletions: QuestCompletionRow[]
  goals: Goal[]
  locations: SavedLocation[]
  notifications: NotificationRow[]
  tx: TxRow[]
  /** wardrobe items bought, per player */
  items: Record<string, string[]>
  /** earned achievements, per player (mirrors player_achievements) */
  achievements: Record<string, { id: string; unlockedAt: string }[]>
  /** finished story acts, per player (mirrors player_story) */
  story: Record<string, number[]>
  /** claimed crew coups, week (Monday) per player (mirrors crew_coups) */
  coups: Record<string, string[]>
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const now = () => new Date().toISOString()

const defaultSettings = (): UserSettings => ({
  sound: true,
  haptics: true,
  notificationsEnabled: true,
  notificationPrefs: { mission_new: true, mission_update: true, message: true, mission_complete: true, level_up: true, connection: true, duo_level: true, achievement: true },
  quietStart: null,
  quietEnd: null,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin',
  reducedMotion: false,
  discoverable: true,
  acceptMissions: true,
})

function emptyDb(): DB {
  return {
    version: 1,
    profiles: {},
    settings: {},
    skills: {},
    connections: [],
    conversations: [],
    messages: [],
    missions: [],
    assignments: [],
    completions: [],
    quests: [],
    questCompletions: [],
    goals: [],
    locations: [],
    notifications: [],
    tx: [],
    items: {},
    achievements: {},
    story: {},
    coups: {},
  }
}

function newProfile(id: string, name: string, code: string, extra: Partial<Profile> = {}): Profile {
  return {
    id,
    playerName: name,
    avatar: { ...DEFAULT_AVATAR },
    look: { ...DEFAULT_LOOK },
    avatarUrl: null,
    interests: [],
    goalsNote: '',
    xpTotal: 0,
    credits: 0,
    missionsCompleted: 0,
    inviteCode: code,
    onboarded: false,
    createdAt: now(),
    title: null,
    ...extra,
  }
}

function inviteCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => a[Math.floor(Math.random() * a.length)]).join('')
}

const BOT_REPLIES = [
  'Haha, klingt nach einem Plan 😎',
  'Bin dabei! Sag Bescheid, wann.',
  'Copy that. 🌴',
  'Okay okay, Mission angenommen… fast 😄',
  'Nice! Ich bring Snacks mit.',
]

export const DEMO_PUSH_KEY = 'sq-demo-push'

export class DemoBackend implements Backend {
  readonly kind = 'demo' as const
  config = DEFAULT_CONFIG
  private listeners = new Set<() => void>()
  private heartbeat: number | undefined

  constructor() {
    window.addEventListener('storage', (e) => {
      if (e.key === DB_KEY) this.emit()
    })
  }

  // ------------------------------------------------------------------ storage
  private read(): DB {
    const raw = localStorage.getItem(DB_KEY)
    if (!raw) return emptyDb()
    try {
      const db = { ...emptyDb(), ...(JSON.parse(raw) as DB) }
      // saves from before the wardrobe stored numeric avatars
      for (const p of Object.values(db.profiles)) {
        p.avatar = normalizeAvatar(p.avatar)
        p.look = normalizeLook(p.look)
        p.title ??= null
      }
      db.story ??= {}
      db.coups ??= {}
      for (const st of Object.values(db.settings)) st.notificationPrefs.achievement ??= true
      return db
    } catch {
      return emptyDb()
    }
  }
  private write(db: DB) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db))
    } catch {
      throw new GameError('Demo-Speicher ist voll. Entferne Bilder oder setze die Demo zurück.')
    }
  }
  private tx<T>(fn: (db: DB, me: string) => T): T {
    const db = this.read()
    const me = this.me()
    const result = fn(db, me)
    // like the server's triggers: re-check achievements after every change, inside the same write
    for (const id of Object.keys(db.profiles)) this.checkAchievements(db, id)
    this.write(db)
    queueMicrotask(() => this.emit())
    return result
  }
  private emit() {
    this.listeners.forEach((l) => l())
  }
  private me(): string {
    const id = sessionStorage.getItem(PLAYER_KEY) ?? localStorage.getItem(PLAYER_KEY)
    if (!id) throw new GameError('Keine Demo-Session')
    return id
  }

  // ------------------------------------------------------------------ demo-only helpers
  static hasSave() {
    return !!localStorage.getItem(DB_KEY)
  }
  static reset() {
    localStorage.removeItem(DB_KEY)
    localStorage.removeItem(PLAYER_KEY)
    sessionStorage.removeItem(PLAYER_KEY)
    for (const k of Object.keys(localStorage)) if (k.startsWith(PRESENCE_KEY)) localStorage.removeItem(k)
  }
  /** start (or resume) the demo as the main demo player */
  start() {
    const db = this.read()
    let mainId = localStorage.getItem(PLAYER_KEY)
    if (!mainId || !db.profiles[mainId]) {
      mainId = 'demo-player'
      db.profiles[mainId] = newProfile(mainId, 'Player', inviteCode())
      db.settings[mainId] = defaultSettings()
      localStorage.setItem(PLAYER_KEY, mainId)
    }
    if (!db.profiles[DEMO_BOT_ID]) {
      db.profiles[DEMO_BOT_ID] = newProfile(DEMO_BOT_ID, 'Nova', DEMO_BOT_CODE, {
        avatar: { ...DEFAULT_AVATAR, skin: 'skin-2', hair: 'hair-spacebuns', hairColor: 'hc-pink', top: 'top-hawaii', face: 'face-heart', scene: 'scene-palms', eyes: 'eyes-happy' },
        look: { ...DEFAULT_LOOK, mum: 2, dad: 7, mix: 0.3, eyeSize: 0.3, lipFull: 0.2, height: -0.3 },
        onboarded: true,
        interests: ['adventure', 'relationship', 'creativity'],
        isDemoBot: true,
        xpTotal: 1850,
        credits: 420,
        missionsCompleted: 14,
      })
      db.settings[DEMO_BOT_ID] = defaultSettings()
      db.skills[DEMO_BOT_ID] = { exploration: 520, social: 610, creativity: 380, fitness: 340 }
      db.items[DEMO_BOT_ID] = ['hair-spacebuns', 'top-hawaii', 'face-heart', 'scene-palms']
    }
    if (!sessionStorage.getItem(PLAYER_KEY)) sessionStorage.setItem(PLAYER_KEY, mainId)
    this.write(db)
    this.startHeartbeat()
  }
  /** switch this tab to the other demo character (to test both sides of the loop) */
  switchPlayer() {
    const me = this.me()
    const main = localStorage.getItem(PLAYER_KEY)!
    sessionStorage.setItem(PLAYER_KEY, me === DEMO_BOT_ID ? main : DEMO_BOT_ID)
    this.startHeartbeat()
    this.emit()
  }
  playingAsBot() {
    try {
      return this.me() === DEMO_BOT_ID
    } catch {
      return false
    }
  }
  private startHeartbeat() {
    window.clearInterval(this.heartbeat)
    const beat = () => {
      try {
        // own key: never rewrite the shared save from a timer (lost updates between tabs)
        localStorage.setItem(PRESENCE_KEY + this.me(), String(Date.now()))
      } catch {
        /* ignore */
      }
    }
    beat()
    this.heartbeat = window.setInterval(beat, 5000)
  }
  private botIsHuman(_db?: DB) {
    return Date.now() - Number(localStorage.getItem(PRESENCE_KEY + DEMO_BOT_ID) ?? 0) < 12000
  }
  /** Nova reacts on her own while nobody plays her in another tab */
  private botLater(fn: (db: DB) => void, delay = 2500) {
    window.setTimeout(() => {
      const db = this.read()
      if (this.botIsHuman(db)) return
      fn(db)
      this.write(db)
      this.emit()
    }, delay)
  }

  // ------------------------------------------------------------------ session
  async currentUserId() {
    try {
      const id = this.me()
      return this.read().profiles[id] ? id : null
    } catch {
      return null
    }
  }
  async signUp(): Promise<{ needsConfirmation: boolean }> {
    throw new GameError('Im Demo-Modus gibt es keine Accounts.')
  }
  async signIn() {
    throw new GameError('Im Demo-Modus gibt es keine Accounts.')
  }
  async signOut() {
    sessionStorage.removeItem(PLAYER_KEY)
    window.clearInterval(this.heartbeat)
  }

  subscribe(onChange: () => void) {
    this.listeners.add(onChange)
    return () => this.listeners.delete(onChange)
  }

  // ------------------------------------------------------------------ snapshot
  async load(): Promise<Snapshot> {
    this.touchWorld()
    const db = this.read()
    const me = this.me()
    const myConns = db.connections.filter(
      (c) => (c.requesterId === me || c.addresseeId === me) && (c.status !== 'blocked' || c.requesterId === me),
    )
    const visible = new Set([me, ...myConns.filter((c) => c.status !== 'blocked').map((c) => (c.requesterId === me ? c.addresseeId : c.requesterId))])
    const profiles: Record<string, Profile> = {}
    visible.forEach((id) => db.profiles[id] && (profiles[id] = db.profiles[id]))

    const missions: Mission[] = db.missions
      .filter((m) => m.creatorId === me || db.assignments.some((a) => a.missionId === m.id && a.assigneeId === me && a.status !== 'draft'))
      .map((m) => ({ ...m, assignments: db.assignments.filter((a) => a.missionId === m.id) }))

    const conversations: Conversation[] = db.conversations
      .filter((c) => c.members.some((m) => m.userId === me))
      .map((c) => ({
        id: c.id,
        memberIds: c.members.map((m) => m.userId),
        lastReadAt: c.members.find((m) => m.userId === me)!.lastReadAt,
        messages: db.messages.filter((m) => m.conversationId === c.id).slice(-300),
      }))

    const today = localDate(new Date(), db.settings[me]?.timezone)
    const settings = db.settings[me] ?? defaultSettings()
    const skills = Object.fromEntries(
      (['fitness', 'mental', 'knowledge', 'creativity', 'exploration', 'discipline', 'social'] as SkillKey[]).map((s) => [s, db.skills[me]?.[s] ?? 0]),
    ) as Record<SkillKey, number>

    return {
      me: db.profiles[me],
      profiles,
      connections: myConns.map((c) => ({ ...c, otherId: c.requesterId === me ? c.addresseeId : c.requesterId })),
      missions,
      conversations,
      quests: db.quests
        .filter((q) => q.ownerId === me)
        .map((q) => ({
          ...q,
          completions: db.questCompletions
            .filter((c) => c.questId === q.id)
            .sort((a, b) => b.doneOn.localeCompare(a.doneOn))
            .slice(0, 60)
            .map((c) => ({ date: c.doneOn, value: c.value })),
        })),
      goals: db.goals.filter((g) => g.ownerId === me),
      locations: db.locations.filter(
        (l) =>
          l.ownerId === me ||
          (l.connectionId && myConns.some((c) => c.id === l.connectionId && c.status === 'accepted')),
      ),
      notifications: db.notifications.filter((n) => n.userId === me).slice(-100).reverse(),
      transactions: db.tx
        .filter((t) => t.userId === me || (t.connectionId && myConns.some((c) => c.id === t.connectionId)))
        .slice(-200)
        .reverse(),
      skills,
      settings,
      selfXpToday: this.selfXpToday(db, me, today),
      ownedItems: db.items[me] ?? [],
      achievements: db.achievements[me] ?? [],
      achievementStats: this.achievementStats(db, me),
      story: [...(db.story[me] ?? [])].sort((a, b) => a - b),
      territory: this.territory(db, me),
      coup: this.coupState(db, me),
    }
  }

  // ------------------------------------------------------------------ achievements (mirrors 20261213000000_achievements.sql)
  private achievementStats(db: DB, user: string): AchievementStats {
    const p = db.profiles[user]
    const conns = db.connections.filter((c) => c.status === 'accepted' && (c.requesterId === user || c.addresseeId === user))
    const qc = db.questCompletions.filter((c) => c.userId === user && c.xp > 0)
    return {
      missions: p?.missionsCompleted ?? 0,
      crewDone: db.completions.filter((c) => c.userId === user && c.creatorId !== user && c.xp > 0).length,
      sentDone: db.completions.filter((c) => c.creatorId === user && c.userId !== user && c.xp > 0).length,
      quests: qc.length,
      questDays: new Set(qc.map((c) => c.doneOn)).size,
      level: levelForXp(p?.xpTotal ?? 0, this.config),
      crew: conns.length,
      duo: Math.max(0, ...conns.map((c) => duoProgress(c.bondPoints, this.config).level)),
      explored: new Set(
        db.completions
          .filter((c) => c.userId === user && c.xp > 0)
          .map((c) => db.assignments.find((x) => x.id === c.assignmentId)?.proof)
          .filter((p): p is NonNullable<typeof p> => p?.lat != null && p?.lng != null)
          .map((p) => `${Math.round(p.lat! / 0.002)}:${Math.round(p.lng! / 0.002)}`),
      ).size,
      items: (db.items[user] ?? []).length,
      skills: Object.values(db.skills[user] ?? {}).filter((x) => (x ?? 0) > 0).length,
    }
  }
  /** mirrors my_territory(): own blocks with a GPS check-in on a rewarded mission */
  private territory(db: DB, user: string): [number, number, number][] {
    const cells = new Map<string, [number, number, number]>()
    for (const c of db.completions) {
      if (c.userId !== user || c.xp <= 0) continue
      const p = db.assignments.find((x) => x.id === c.assignmentId)?.proof
      if (p?.lat == null || p?.lng == null) continue
      const i = Math.round(p.lat / 0.002), j = Math.round(p.lng / 0.002)
      const cell = cells.get(`${i}:${j}`) ?? [i, j, 0]
      cell[2]++
      cells.set(`${i}:${j}`, cell)
    }
    return [...cells.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  }

  // ------------------------------------------------------------------ crew coup (mirrors 20261218000000_crew_coup.sql)
  private coupState(db: DB, user: string): CoupState {
    const tz = db.settings[user]?.timezone
    const week = weekStart(localDate(new Date(), tz))
    const end = addDays(week, 7)
    const crew = db.connections
      .filter((c) => c.status === 'accepted' && (c.requesterId === user || c.addresseeId === user))
      .map((c) => (c.requesterId === user ? c.addresseeId : c.requesterId))
    const done = db.completions.filter((c) => {
      if (c.xp <= 0 || (c.userId !== user && !crew.includes(c.userId))) return false
      const d = localDate(new Date(c.createdAt), tz)
      return d >= week && d < end
    })
    return {
      ...coupTerms(crew.length),
      week,
      endsAt: new Date(end + 'T00:00:00').toISOString(),
      crew: crew.length,
      total: done.length,
      mine: done.filter((c) => c.userId === user).length,
      claimed: (db.coups[user] ?? []).includes(week),
    }
  }
  async claimCrewCoup(): Promise<CoupClaim> {
    return this.tx((db, me) => {
      const st = this.coupState(db, me)
      if (st.claimed) return { alreadyClaimed: true as const }
      if (st.mine < 1) throw new GameError('Du musst selbst mindestens eine Mission beitragen')
      if (st.total < st.goal) throw new GameError('Coup noch nicht geschafft')
      ;(db.coups[me] ??= []).push(st.week)
      const lv = this.book(db, me, st.xp, st.credits, 'coup', `coup:${st.week}`, `Crew-Coup ${st.week}`)
      return { xp: st.xp, credits: st.credits, levelBefore: lv.levelBefore, levelAfter: lv.levelAfter }
    })
  }

  // ------------------------------------------------------------------ story (mirrors 20261217000000_story.sql)
  async claimStoryAct(act: number): Promise<StoryClaim> {
    return this.tx((db, me) => {
      const a = ACT[act]
      if (!a) throw new GameError('Unbekannter Akt')
      const done = (db.story[me] ??= [])
      if (done.includes(act)) return { alreadyClaimed: true as const }
      if (act > 1 && !done.includes(act - 1)) throw new GameError('Erst den vorherigen Akt abschließen')
      if (!actReady(a, this.achievementStats(db, me))) throw new GameError('Akt noch nicht geschafft')
      done.push(act)
      const lv = this.book(db, me, a.xp, a.credits, 'story', `story:${act}`, `Story: Akt ${act} – ${a.title}`)
      this.checkAchievements(db, me)
      return { act, xp: a.xp, credits: a.credits, levelBefore: lv.levelBefore, levelAfter: lv.levelAfter }
    })
  }

  private checkAchievements(db: DB, user: string) {
    if (!db.profiles[user]) return
    const have = (db.achievements[user] ??= [])
    for (const a of reached(this.achievementStats(db, user))) {
      if (have.some((x) => x.id === a.id)) continue
      have.push({ id: a.id, unlockedAt: now() })
      if (a.credits > 0) {
        db.profiles[user].credits += a.credits
        db.tx.push({ id: uid(), userId: user, currency: 'credits', amount: a.credits, reason: `Erfolg: ${a.name}`, createdAt: now(), sourceId: `ach:${a.id}`, sourceType: 'achievement' })
      }
      this.notify(db, user, 'achievement', 'Erfolg freigeschaltet', a.name + (a.title ? ` · Titel „${a.title}“` : ''), { achievement_id: a.id, credits: a.credits, title: a.title ?? null })
    }
  }

  private selfXpToday(db: DB, user: string, today: string) {
    const tz = db.settings[user]?.timezone
    return db.tx
      .filter((t) => t.userId === user && t.currency === 'xp' && (t.sourceType === 'self_mission' || t.sourceType === 'quest'))
      .filter((t) => localDate(new Date(t.createdAt), tz) === today)
      .reduce((s, t) => s + t.amount, 0)
  }

  // ------------------------------------------------------------------ helpers mirroring SQL
  private connectionBetween(db: DB, a: string, b: string) {
    return db.connections.find((c) => (c.requesterId === a && c.addresseeId === b) || (c.requesterId === b && c.addresseeId === a))
  }
  private isConnected(db: DB, a: string, b: string) {
    return a === b || this.connectionBetween(db, a, b)?.status === 'accepted'
  }
  private notify(db: DB, userId: string, type: NotificationType, title: string, body: string, payload: Record<string, unknown> = {}) {
    db.notifications.push({ id: uid(), userId, type, title, body, payload, readAt: null, createdAt: now() })
  }
  private dm(db: DB, a: string, b: string) {
    let c = db.conversations.find((c) => c.members.some((m) => m.userId === a) && c.members.some((m) => m.userId === b))
    if (!c) {
      c = { id: uid(), members: [{ userId: a, lastReadAt: null }, { userId: b, lastReadAt: null }], createdAt: now() }
      db.conversations.push(c)
    }
    return c.id
  }
  private postMessage(db: DB, conversationId: string, senderId: string | null, kind: Message['kind'], body: string, extra: Partial<Message> = {}) {
    db.messages.push({
      id: uid(),
      conversationId,
      senderId,
      kind,
      body,
      missionId: null,
      imageUrl: null,
      lat: null,
      lng: null,
      createdAt: now(),
      ...extra,
    })
  }
  private systemMessage(db: DB, a: string, b: string, body: string, missionId: string | null = null) {
    if (a === b) return
    this.postMessage(db, this.dm(db, a, b), null, 'system', body, { missionId })
  }
  private name(db: DB, id: string) {
    return db.profiles[id]?.playerName ?? 'Player'
  }
  private addSkillXp(db: DB, user: string, skills: SkillKey[], xp: number) {
    if (xp <= 0 || skills.length === 0) return
    const share = Math.max(1, Math.round(xp / skills.length))
    db.skills[user] ??= {}
    skills.forEach((s) => (db.skills[user][s] = (db.skills[user][s] ?? 0) + share))
  }
  private book(db: DB, user: string, xp: number, credits: number, sourceType: string, sourceId: string, reason: string) {
    if (db.tx.some((t) => t.userId === user && t.sourceType === sourceType && t.sourceId === sourceId && t.currency === 'xp')) {
      throw new GameError('Belohnung bereits vergeben')
    }
    const p = db.profiles[user]
    const before = levelForXp(p.xpTotal, this.config)
    p.xpTotal += xp
    p.credits += credits
    const t = now()
    db.tx.push({ id: uid(), userId: user, currency: 'xp', amount: xp, reason, createdAt: t, sourceId, sourceType })
    db.tx.push({ id: uid(), userId: user, currency: 'credits', amount: credits, reason, createdAt: t, sourceId, sourceType })
    const after = levelForXp(p.xpTotal, this.config)
    if (after > before) this.notify(db, user, 'level_up', 'Level-Aufstieg', `Level ${after} erreicht`, { level: after })
    return { levelBefore: before, levelAfter: after, xpTotal: p.xpTotal }
  }

  private grantMission(db: DB, assignmentId: string, creatorNote: string | null = null): RewardResult {
    const a = db.assignments.find((x) => x.id === assignmentId)!
    const m = db.missions.find((x) => x.id === a.missionId)!
    if (a.status === 'completed' || db.completions.some((c) => c.assignmentId === a.id)) throw new GameError('Mission bereits abgeschlossen')
    const isSelf = m.creatorId === a.assigneeId
    const tz = db.settings[a.assigneeId]?.timezone
    const today = localDate(new Date(), tz)
    let xp = m.rewardXp
    let credits = m.rewardCredits
    let capped = false
    if (isSelf) {
      const r = applySelfCap(xp, credits, this.selfXpToday(db, a.assigneeId, today), this.config)
      ;({ xp, credits, capped } = r)
      const selfToday = db.completions.filter(
        (c) => c.userId === a.assigneeId && c.creatorId === a.assigneeId && c.xp > 0 && localDate(new Date(c.createdAt), tz) === today,
      ).length
      if (selfToday >= this.config.caps.selfMissionsPerDay) {
        xp = 0
        credits = 0
        capped = true
      }
    } else {
      const count = db.completions.filter(
        (c) => c.userId === a.assigneeId && c.creatorId === m.creatorId && c.xp > 0 && localDate(new Date(c.createdAt), tz) === today,
      ).length
      if (count >= this.config.caps.peerMissionsPerCreatorPerDay) {
        xp = 0
        credits = 0
        capped = true
      }
    }
    const completion: CompletionRow = { id: uid(), assignmentId: a.id, userId: a.assigneeId, creatorId: m.creatorId, xp, credits, bond: 0, capped, createdAt: now() }
    db.completions.push(completion)
    const lv = this.book(db, a.assigneeId, xp, credits, isSelf ? 'self_mission' : 'mission', a.id, `Mission: ${m.title}`)
    this.addSkillXp(db, a.assigneeId, m.skills, xp)
    if (xp > 0) db.profiles[a.assigneeId].missionsCompleted++ // capped completions can't be farmed for unlocks
    a.status = 'completed'
    a.completedAt = now()

    let bond = 0
    let duoBefore: number | undefined
    let duoAfter: number | undefined
    let connectionId: string | null = null
    if (!isSelf) {
      const conn = this.connectionBetween(db, m.creatorId, a.assigneeId)
      if (conn && conn.status === 'accepted' && !capped) {
        bond = m.rewardBond
        connectionId = conn.id
        duoBefore = duoProgress(conn.bondPoints, this.config).level
        conn.bondPoints += bond
        conn.sharedMissions++
        duoAfter = duoProgress(conn.bondPoints, this.config).level
        db.tx.push({ id: uid(), userId: null, connectionId: conn.id, currency: 'bond', amount: bond, reason: `Mission: ${m.title}`, createdAt: now(), sourceId: a.id, sourceType: 'mission' })
        completion.bond = bond
        if (duoAfter > duoBefore) {
          for (const [u, o] of [[m.creatorId, a.assigneeId], [a.assigneeId, m.creatorId]]) {
            this.notify(db, u, 'duo_level', 'Duo-Level gestiegen', `Duo-Level ${duoAfter} mit ${this.name(db, o)}`, { connection_id: conn.id, level: duoAfter })
          }
        }
      }
      this.notify(db, m.creatorId, 'mission_update', 'Mission geschafft', `${this.name(db, a.assigneeId)} hat „${m.title}“ abgeschlossen`, { mission_id: m.id, assignment_id: a.id })
      this.systemMessage(db, m.creatorId, a.assigneeId, `MISSION COMPLETE · ${m.title}`, m.id)
    }
    const result: RewardResult = {
      xp,
      credits,
      bond,
      capped,
      ...lv,
      duoLevelBefore: duoBefore,
      duoLevelAfter: duoAfter,
      connectionId,
      title: m.title,
      creatorNote,
      creatorId: m.creatorId,
    }
    this.notify(db, a.assigneeId, 'mission_complete', 'Mission geschafft', m.title, { ...result, missionId: m.id, assignmentId: a.id })
    return result
  }

  private announce(db: DB, m: MissionRow) {
    db.assignments
      .filter((a) => a.missionId === m.id && a.assigneeId !== m.creatorId)
      .forEach((a) => {
        this.postMessage(db, this.dm(db, m.creatorId, a.assigneeId), m.creatorId, 'mission', m.title, { missionId: m.id })
        this.notify(db, a.assigneeId, 'mission_new', 'Neue Mission', `${this.name(db, m.creatorId)}: ${m.title}`, { mission_id: m.id, assignment_id: a.id })
        if (a.assigneeId === DEMO_BOT_ID) this.botAccept(a.id)
      })
  }

  private botAccept(assignmentId: string) {
    this.botLater((db) => {
      const a = db.assignments.find((x) => x.id === assignmentId)
      if (!a || a.status !== 'available') return
      const m = db.missions.find((x) => x.id === a.missionId)!
      a.status = 'accepted'
      a.acceptedAt = now()
      this.notify(db, m.creatorId, 'mission_update', m.title, 'Nova hat die Mission angenommen', { mission_id: m.id, assignment_id: a.id, action: 'accept' })
      this.systemMessage(db, DEMO_BOT_ID, m.creatorId, `Nova hat die Mission angenommen · ${m.title}`, m.id)
      this.postMessage(db, this.dm(db, m.creatorId, DEMO_BOT_ID), DEMO_BOT_ID, 'text', 'Mission angenommen! Spiel mich im zweiten Tab, um sie abzuschließen 😉')
    }, 3500)
  }

  private touchWorld() {
    const db = this.read()
    let changed = false
    const t = Date.now()
    for (const m of db.missions) {
      if (m.status === 'scheduled' && m.startsAt && Date.parse(m.startsAt) <= t) {
        m.status = 'active'
        db.assignments
          .filter((a) => a.missionId === m.id && a.status === 'scheduled')
          .forEach((a) => {
            a.status = a.assigneeId === m.creatorId ? 'accepted' : 'available'
            if (a.status === 'accepted') a.acceptedAt = now()
          })
        this.announce(db, m)
        changed = true
      }
    }
    for (const a of db.assignments) {
      const m = db.missions.find((x) => x.id === a.missionId)
      if (!m) continue
      if (a.status === 'scheduled' && a.postponedUntil && Date.parse(a.postponedUntil) <= t) {
        a.status = a.acceptedAt ? 'accepted' : 'available'
        a.postponedUntil = null
        changed = true
      }
      if (m.deadline && Date.parse(m.deadline) < t && ['available', 'scheduled', 'accepted', 'in_progress', 'paused'].includes(a.status)) {
        a.status = 'expired'
        changed = true
      }
    }
    if (changed) this.write(db)
  }

  // ------------------------------------------------------------------ profile & settings
  async updateProfile(patch: ProfilePatch) {
    if (patch.playerName !== undefined && (patch.playerName.trim().length < 2 || patch.playerName.trim().length > 24)) {
      throw new GameError('Spielername: 2–24 Zeichen')
    }
    this.tx((db, me) => {
      if (patch.title != null && !(ACHIEVEMENT[patch.title]?.title && (db.achievements[me] ?? []).some((x) => x.id === patch.title))) {
        throw new GameError('Titel noch nicht freigeschaltet')
      }
      const avatar = patch.avatar ? this.checkAvatar(db, me, patch.avatar) : db.profiles[me].avatar
      const look = patch.look ? normalizeLook(patch.look) : db.profiles[me].look
      Object.assign(db.profiles[me], { ...patch, avatar, look, playerName: patch.playerName?.trim() ?? db.profiles[me].playerName })
    })
  }

  // ------------------------------------------------------------------ wardrobe & shop (mirrors 20261210000000_wardrobe.sql)
  private unlockProgress(db: DB, user: string): UnlockProgress {
    const p = db.profiles[user]
    const duo = Math.max(
      0,
      ...db.connections
        .filter((c) => c.status === 'accepted' && (c.requesterId === user || c.addresseeId === user))
        .map((c) => duoProgress(c.bondPoints, this.config).level),
    )
    return { level: levelForXp(p.xpTotal, this.config), missions: p.missionsCompleted, duo }
  }
  private checkAvatar(db: DB, user: string, next: AvatarConfig): AvatarConfig {
    const before = db.profiles[user].avatar
    const owned = new Set(db.items[user] ?? [])
    const progress = this.unlockProgress(db, user)
    const out = { ...before }
    for (const slot of SLOTS) {
      const id = next[slot]
      const item = ITEM[id]
      if (!item || item.slot !== slot) throw new GameError(`Unbekanntes Item: ${id}`)
      if (before[slot] !== id && !canWear(item, owned, progress)) throw new GameError(`„${item.name}“ gehört dir noch nicht`)
      out[slot] = id
    }
    return out
  }
  async buyItem(itemId: string) {
    return this.tx((db, me) => {
      const item = ITEM[itemId]
      if (!item) throw new GameError('Item nicht gefunden')
      if (item.price === 0) throw new GameError('Dieses Item kann man nicht kaufen')
      const owned = (db.items[me] ??= [])
      if (owned.includes(item.id)) throw new GameError('Gehört dir schon')
      if (lockReason(item, this.unlockProgress(db, me))) throw new GameError('Noch gesperrt')
      const p = db.profiles[me]
      if (p.credits < item.price) throw new GameError('Nicht genug Credits')
      p.credits -= item.price
      owned.push(item.id)
      db.tx.push({ id: uid(), userId: me, currency: 'credits', amount: -item.price, reason: `Shop: ${item.name}`, createdAt: now(), sourceId: uid(), sourceType: 'shop' })
      return { credits: p.credits }
    })
  }
  /** demo only, clearly labelled in the UI: pocket money to try the shop */
  async grantDemoCredits(amount: number) {
    this.tx((db, me) => {
      db.profiles[me].credits += amount
      db.tx.push({ id: uid(), userId: me, currency: 'credits', amount, reason: 'Demo-Startguthaben', createdAt: now(), sourceId: uid(), sourceType: 'demo' })
    })
  }
  async uploadAvatar(file: Blob) {
    const url = await compressImage(file, 256, 0.8)
    this.tx((db, me) => (db.profiles[me].avatarUrl = url))
  }
  async removeAvatar() {
    this.tx((db, me) => (db.profiles[me].avatarUrl = null))
  }
  async updateSettings(patch: Partial<UserSettings>) {
    this.tx((db, me) => (db.settings[me] = { ...(db.settings[me] ?? defaultSettings()), ...patch }))
  }

  // ------------------------------------------------------------------ missions
  async createMission(input: MissionInput) {
    const imageUrl = input.image ? await compressImage(input.image, 720, 0.7) : null
    return this.tx((db, me) => {
      const recipients = [...new Set(input.recipientIds)]
      const c = this.config
      if (!input.title.trim() || input.title.length > 120) throw new GameError('Titel: 1–120 Zeichen')
      if (recipients.length === 0) throw new GameError('Mindestens ein Empfänger erforderlich')
      if (recipients.length > 8) throw new GameError('Maximal 8 Empfänger')
      const tz = db.settings[me]?.timezone
      const today = localDate(new Date(), tz)
      if (db.missions.filter((m) => m.creatorId === me && localDate(new Date(m.createdAt), tz) === today).length >= c.caps.missionsCreatedPerDay) {
        throw new GameError(`Tageslimit erreicht: höchstens ${c.caps.missionsCreatedPerDay} neue Missionen pro Tag`)
      }
      if (!recipients.every((r) => this.isConnected(db, me, r))) throw new GameError('Empfänger ist nicht mit dir verbunden')
      const closed = recipients.find((r) => r !== me && db.settings[r]?.acceptMissions === false)
      if (closed) throw new GameError(`${this.name(db, closed)} nimmt gerade keine Missionen an`)
      if (!DIFFICULTIES.includes(input.difficulty)) throw new GameError('Ungültige Schwierigkeit')
      const selfOnly = recipients.length === 1 && recipients[0] === me
      if (selfOnly && difficultyIndex(input.difficulty) > difficultyIndex(c.caps.maxSelfDifficulty)) {
        throw new GameError(`Eigene Missionen dürfen höchstens ${c.caps.maxSelfDifficulty} sein`)
      }
      let method = input.completionMethod
      if (selfOnly && (method === 'creator' || method === 'joint')) method = 'self'
      if (method === 'joint' && recipients.length < 2) throw new GameError('Gemeinsame Bestätigung braucht mindestens zwei Spieler')
      const objectives = (input.objectives ?? []).map((o) => o.trim()).filter(Boolean)
      if (method === 'checklist' && objectives.length === 0) throw new GameError('Checkliste braucht Teilaufgaben')
      if (method === 'gps' && (input.lat == null || input.lng == null)) throw new GameError('GPS-Check-in braucht einen Ort')
      if (method === 'value' && !(input.valueTarget && input.valueTarget > 0)) throw new GameError('Bitte einen Zielwert angeben')
      if (input.deadline && input.startsAt && input.deadline <= input.startsAt) throw new GameError('Deadline muss nach dem Start liegen')
      const coop = method === 'joint' || input.type === 'coop'
      const rew = baseRewards(input.difficulty, { withBond: !selfOnly, coop }, c)
      const status: MissionRow['status'] = input.asDraft ? 'draft' : input.startsAt && Date.parse(input.startsAt) > Date.now() ? 'scheduled' : 'active'
      const radius = Math.min(Math.max(input.radiusM ?? c.gps.defaultRadius, c.gps.minRadius), c.gps.maxRadius)
      const m: MissionRow = {
        id: uid(),
        creatorId: me,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        type: input.type,
        difficulty: input.difficulty,
        skills: input.skills,
        estMinutes: input.estMinutes ?? null,
        costEstimate: input.costEstimate ?? null,
        budgetLimit: input.budgetLimit ?? null,
        startsAt: input.startsAt ?? null,
        deadline: input.deadline ?? null,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        placeName: input.placeName ?? null,
        radiusM: radius,
        completionMethod: method,
        valueTarget: input.valueTarget ?? null,
        valueUnit: input.valueUnit ?? null,
        altPaths: (input.altPaths ?? []).filter(Boolean).slice(0, 5),
        imageUrl,
        rewardXp: rew.xp,
        rewardCredits: rew.credits,
        rewardBond: rew.bond,
        status,
        createdAt: now(),
        objectives: objectives.map((title, position) => ({ id: uid(), title, position })),
      }
      db.missions.push(m)
      for (const r of recipients) {
        const st = status === 'draft' ? 'draft' : status === 'scheduled' ? 'scheduled' : r === me ? 'accepted' : 'available'
        db.assignments.push({
          id: uid(),
          missionId: m.id,
          assigneeId: r,
          status: st,
          doneObjectives: [],
          postponedUntil: null,
          acceptedAt: st === 'accepted' ? now() : null,
          submittedAt: null,
          completedAt: null,
          proof: null,
          responseNote: null,
          granted: null,
        })
      }
      if (status === 'active') this.announce(db, m)
      return m.id
    })
  }

  async publishMission(missionId: string) {
    this.tx((db, me) => {
      const m = db.missions.find((x) => x.id === missionId && x.creatorId === me)
      if (!m || m.status !== 'draft') throw new GameError('Entwurf nicht gefunden')
      const scheduled = m.startsAt && Date.parse(m.startsAt) > Date.now()
      m.status = scheduled ? 'scheduled' : 'active'
      db.assignments
        .filter((a) => a.missionId === m.id)
        .forEach((a) => {
          a.status = scheduled ? 'scheduled' : a.assigneeId === me ? 'accepted' : 'available'
          if (a.status === 'accepted') a.acceptedAt = now()
        })
      if (!scheduled) this.announce(db, m)
    })
  }

  async cancelMission(missionId: string) {
    this.tx((db, me) => {
      const m = db.missions.find((x) => x.id === missionId && x.creatorId === me)
      if (!m) throw new GameError('Mission nicht gefunden')
      if (m.status === 'draft') {
        db.missions = db.missions.filter((x) => x.id !== m.id)
        db.assignments = db.assignments.filter((a) => a.missionId !== m.id)
        return
      }
      m.status = 'cancelled'
      db.assignments
        .filter((a) => a.missionId === m.id && !['completed', 'declined', 'expired', 'cancelled'].includes(a.status))
        .forEach((a) => {
          a.status = 'cancelled'
          if (a.assigneeId !== me) {
            this.notify(db, a.assigneeId, 'mission_update', 'Mission abgebrochen', m.title, { mission_id: m.id })
            this.systemMessage(db, me, a.assigneeId, `Mission abgebrochen · ${m.title}`, m.id)
          }
        })
    })
  }

  async respondMission(assignmentId: string, action: string, note?: string, until?: string) {
    this.tx((db, me) => {
      const a = db.assignments.find((x) => x.id === assignmentId && x.assigneeId === me)
      if (!a) throw new GameError('Mission nicht gefunden')
      const m = db.missions.find((x) => x.id === a.missionId)!
      if (m.status === 'cancelled') throw new GameError('Mission wurde abgebrochen')
      const s = a.status
      const next =
        action === 'accept' && ['available', 'scheduled'].includes(s) ? 'accepted'
        : action === 'decline' && ['available', 'scheduled'].includes(s) ? 'declined'
        : action === 'start' && s === 'accepted' ? 'in_progress'
        : action === 'pause' && s === 'in_progress' ? 'paused'
        : action === 'resume' && s === 'paused' ? 'in_progress'
        : action === 'abandon' && ['accepted', 'in_progress', 'paused'].includes(s) ? 'declined'
        : action === 'postpone' && ['available', 'accepted', 'in_progress', 'paused'].includes(s) ? 'scheduled'
        : action === 'negotiate' && ['available', 'scheduled', 'accepted'].includes(s) ? s
        : null
      if (!next) throw new GameError(`Aktion ${action} ist im Status ${s} nicht möglich`)
      if (action === 'postpone' && (!until || Date.parse(until) <= Date.now())) throw new GameError('Bitte einen Zeitpunkt in der Zukunft wählen')
      if (m.deadline && Date.parse(m.deadline) < Date.now() && ['accept', 'start', 'resume'].includes(action)) throw new GameError('Deadline ist abgelaufen')
      a.status = next as Assignment['status']
      if (action === 'accept') a.acceptedAt = now()
      if (action === 'postpone') a.postponedUntil = until!
      if (note) a.responseNote = note
      if (m.creatorId !== me && ['accept', 'decline', 'postpone', 'negotiate', 'abandon'].includes(action)) {
        const msg = {
          accept: ' hat die Mission angenommen',
          decline: ' hat die Mission abgelehnt',
          postpone: ' hat die Mission verschoben',
          negotiate: ' möchte die Mission neu abstimmen',
          abandon: ' hat die Mission beendet',
        }[action as 'accept']
        this.notify(db, m.creatorId, 'mission_update', m.title, this.name(db, me) + msg, { mission_id: m.id, assignment_id: a.id, action, note })
        this.systemMessage(db, me, m.creatorId, `${this.name(db, me)}${msg} · ${m.title}${note ? ` – „${note}“` : ''}`, m.id)
      }
    })
  }

  async toggleObjective(assignmentId: string, objectiveId: string, done: boolean) {
    this.tx((db, me) => {
      const a = db.assignments.find((x) => x.id === assignmentId && x.assigneeId === me)
      if (!a) throw new GameError('Mission nicht gefunden')
      if (!['accepted', 'in_progress', 'paused'].includes(a.status)) throw new GameError('Mission ist nicht aktiv')
      const m = db.missions.find((x) => x.id === a.missionId)!
      if (!m.objectives.some((o) => o.id === objectiveId)) throw new GameError('Teilaufgabe nicht gefunden')
      a.doneObjectives = done ? [...new Set([...a.doneObjectives, objectiveId])] : a.doneObjectives.filter((x) => x !== objectiveId)
      if (a.status === 'accepted') a.status = 'in_progress'
    })
  }

  async submitCompletion(assignmentId: string, sub: CompletionSubmission): Promise<SubmitResult> {
    const photoUrl = sub.photo ? await compressImage(sub.photo, 720, 0.7) : null
    return this.tx((db, me) => {
      const a = db.assignments.find((x) => x.id === assignmentId && x.assigneeId === me)
      if (!a) throw new GameError('Mission nicht gefunden')
      const m = db.missions.find((x) => x.id === a.missionId)!
      if (a.status === 'completed') throw new GameError('Mission bereits abgeschlossen')
      if (!['accepted', 'in_progress', 'paused'].includes(a.status)) throw new GameError(`Mission ist nicht aktiv (${a.status})`)
      if (m.deadline && Date.parse(m.deadline) < Date.now()) {
        a.status = 'expired'
        throw new GameError('Deadline ist abgelaufen')
      }
      const open = m.objectives.filter((o) => !a.doneObjectives.includes(o.id)).length
      if (open > 0) throw new GameError(`Noch ${open} Teilaufgabe(n) offen`)
      const proof: Assignment['proof'] = {}
      if (sub.note) proof.note = sub.note.slice(0, 500)
      if (photoUrl) proof.photoUrl = photoUrl
      let gpsFailed = false
      switch (m.completionMethod) {
        case 'photo':
          if (!photoUrl) throw new GameError('Foto als Nachweis erforderlich')
          break
        case 'value':
          if (sub.value == null || Number.isNaN(sub.value)) throw new GameError('Bitte Wert eintragen')
          proof.value = sub.value
          if (sub.value < (m.valueTarget ?? 0)) throw new GameError(`Ziel noch nicht erreicht (${sub.value} / ${m.valueTarget} ${m.valueUnit ?? ''})`)
          break
        case 'gps':
          if (sub.requestManual) gpsFailed = true
          else {
            if (sub.lat == null || sub.lng == null) throw new GameError('Standort erforderlich')
            const d = distanceM(sub.lat, sub.lng, m.lat!, m.lng!)
            Object.assign(proof, { lat: sub.lat, lng: sub.lng, accuracy: sub.accuracy ?? 0, distance: Math.round(d) })
            if (!gpsCheck(d, m.radiusM, sub.accuracy ?? 0, this.config)) throw new GameError(`Noch ${Math.round(d - m.radiusM)} m vom Ziel entfernt`)
          }
          break
      }
      let needsConfirmation = false
      if (gpsFailed) {
        if (m.creatorId !== me) needsConfirmation = true
        else if (!photoUrl) throw new GameError('Alternative Bestätigung: bitte ein Foto als Nachweis hinzufügen')
      }
      if (m.completionMethod === 'creator' && m.creatorId !== me) needsConfirmation = true
      a.proof = proof
      a.submittedAt = now()

      if (m.completionMethod === 'joint') {
        a.status = 'awaiting_confirmation'
        const siblings = db.assignments.filter((x) => x.missionId === m.id)
        const pending = siblings.filter((x) => !['awaiting_confirmation', 'completed', 'declined', 'cancelled', 'expired'].includes(x.status)).length
        if (pending > 0) {
          siblings
            .filter((x) => x.assigneeId !== me && !['declined', 'cancelled', 'expired'].includes(x.status))
            .forEach((x) => this.notify(db, x.assigneeId, 'mission_update', m.title, `${this.name(db, me)} hat den eigenen Teil bestätigt`, { mission_id: m.id }))
          return { status: 'awaiting_confirmation' as const, waitingFor: pending }
        }
        siblings.filter((x) => x.status === 'awaiting_confirmation' && x.id !== a.id).forEach((x) => this.grantMission(db, x.id))
        return this.grantMission(db, a.id)
      }
      if (needsConfirmation) {
        a.status = 'awaiting_confirmation'
        this.notify(db, m.creatorId, 'mission_update', 'Bestätigung benötigt', `${this.name(db, me)} hat „${m.title}“ erledigt`, { mission_id: m.id, assignment_id: a.id, action: 'confirm' })
        this.systemMessage(db, me, m.creatorId, `${this.name(db, me)} wartet auf deine Bestätigung · ${m.title}`, m.id)
        if (m.creatorId === DEMO_BOT_ID) {
          this.botLater((db2) => {
            const a2 = db2.assignments.find((x) => x.id === a.id)
            if (a2?.status === 'awaiting_confirmation') this.grantMission(db2, a2.id, 'Stark gemacht! 💖 – Nova')
          }, 4000)
        }
        return { status: 'awaiting_confirmation' as const }
      }
      return this.grantMission(db, a.id)
    })
  }

  async confirmCompletion(assignmentId: string, approve: boolean, note?: string) {
    return this.tx((db, me) => {
      const a = db.assignments.find((x) => x.id === assignmentId)
      const m = a && db.missions.find((x) => x.id === a.missionId)
      if (!a || !m || m.creatorId !== me) throw new GameError('Nur der Auftraggeber kann bestätigen')
      if (a.status !== 'awaiting_confirmation') throw new GameError('Keine Bestätigung offen')
      if (approve) return this.grantMission(db, a.id, note || null)
      a.status = 'in_progress'
      a.responseNote = note ?? null
      a.submittedAt = null
      this.notify(db, a.assigneeId, 'mission_update', m.title, `Noch nicht ganz – ${note || 'bitte nochmal versuchen'}`, { mission_id: m.id, assignment_id: a.id })
      this.systemMessage(db, me, a.assigneeId, `Nachweis zurückgegeben · ${m.title}${note ? ` – „${note}“` : ''}`, m.id)
      return { status: 'in_progress' as const }
    })
  }

  // ------------------------------------------------------------------ quests & goals
  async createQuest(input: QuestInput) {
    this.tx((db, me) => {
      if (!input.title.trim()) throw new GameError('Titel fehlt')
      if (difficultyIndex(input.difficulty) > difficultyIndex(this.config.caps.maxQuestDifficulty)) {
        throw new GameError(`Daily Quests dürfen höchstens ${this.config.caps.maxQuestDifficulty} sein`)
      }
      db.quests.push({
        id: uid(),
        ownerId: me,
        goalId: input.goalId ?? null,
        title: input.title.trim(),
        difficulty: input.difficulty,
        skills: input.skills,
        frequency: input.frequency,
        weekdays: input.weekdays?.length ? input.weekdays : [1, 2, 3, 4, 5, 6, 7],
        timesPerWeek: Math.min(7, Math.max(1, input.timesPerWeek ?? 3)),
        valueTarget: input.valueTarget ?? null,
        valueUnit: input.valueUnit ?? null,
        active: true,
        createdAt: now(),
      })
    })
  }
  async setQuestActive(questId: string, active: boolean) {
    this.tx((db, me) => {
      const q = db.quests.find((x) => x.id === questId && x.ownerId === me)
      if (q) q.active = active
    })
  }
  async deleteQuest(questId: string) {
    this.tx((db, me) => {
      db.quests = db.quests.filter((q) => !(q.id === questId && q.ownerId === me))
      db.questCompletions = db.questCompletions.filter((c) => c.questId !== questId)
    })
  }
  async completeQuest(questId: string, value?: number | null): Promise<RewardResult> {
    return this.tx((db, me) => {
      const q = db.quests.find((x) => x.id === questId && x.ownerId === me)
      if (!q || !q.active) throw new GameError('Quest nicht gefunden')
      const tz = db.settings[me]?.timezone
      const today = localDate(new Date(), tz)
      const completions = db.questCompletions.filter((c) => c.questId === q.id).map((c) => ({ date: c.doneOn, value: c.value }))
      if (!questState({ ...q, completions }, today).canComplete) throw new GameError('Für diesen Zeitraum bereits erledigt')
      if (q.valueTarget != null && (value == null || value < q.valueTarget)) throw new GameError(`Ziel: ${q.valueTarget} ${q.valueUnit ?? ''}`)
      const r = this.config.rewards[q.difficulty as Difficulty]
      let { xp, credits, capped } = applySelfCap(r.xp, r.credits, this.selfXpToday(db, me, today), this.config)
      if (db.questCompletions.filter((c) => c.userId === me && c.doneOn === today && c.xp > 0).length >= this.config.caps.questsPerDay) {
        xp = 0
        credits = 0
        capped = true
      }
      const cid = uid()
      db.questCompletions.push({ id: cid, questId: q.id, userId: me, doneOn: today, value: value ?? null, xp, createdAt: now() })
      const lv = this.book(db, me, xp, credits, 'quest', cid, `Daily Quest: ${q.title}`)
      this.addSkillXp(db, me, q.skills, xp)
      return { xp, credits, bond: 0, capped, ...lv, title: q.title }
    })
  }
  async createGoal(title: string, description: string, skill: string | null) {
    return this.tx((db, me) => {
      if (!title.trim()) throw new GameError('Titel fehlt')
      const g: Goal = { id: uid(), ownerId: me, title: title.trim(), description, skill: skill as SkillKey | null, createdAt: now() }
      db.goals.push(g)
      return g.id
    })
  }
  async deleteGoal(goalId: string) {
    this.tx((db, me) => {
      db.goals = db.goals.filter((g) => !(g.id === goalId && g.ownerId === me))
      db.quests.forEach((q) => q.goalId === goalId && (q.goalId = null))
    })
  }

  // ------------------------------------------------------------------ connections
  async requestConnection(code: string, type: ConnectionType) {
    return this.tx((db, me) => {
      const target = Object.values(db.profiles).find((p) => p.inviteCode === code.trim().toUpperCase())
      if (!target || target.id === me) throw new GameError('Code ungültig')
      const existing = this.connectionBetween(db, me, target.id)
      // hidden players answer exactly like an unknown code
      if (!existing && db.settings[target.id]?.discoverable === false) throw new GameError('Code ungültig')
      if (existing) {
        if (existing.status === 'blocked') throw new GameError('Code ungültig')
        if (existing.status === 'accepted') throw new GameError('Ihr seid bereits verbunden')
        if (existing.addresseeId === me) {
          this.acceptConnection(db, existing)
          return 'accepted' as const
        }
        return 'pending' as const
      }
      const c: DB['connections'][number] = {
        id: uid(),
        requesterId: me,
        addresseeId: target.id,
        type,
        status: 'pending',
        bondPoints: 0,
        sharedMissions: 0,
        createdAt: now(),
        acceptedAt: null,
      }
      db.connections.push(c)
      this.notify(db, target.id, 'connection_request', 'Neue Crew-Anfrage', `${this.name(db, me)} möchte sich verbinden`, { connection_id: c.id })
      if (target.id === DEMO_BOT_ID) {
        this.botLater((db2) => {
          const c2 = db2.connections.find((x) => x.id === c.id)
          if (!c2 || c2.status !== 'pending') return
          this.acceptConnection(db2, c2)
          const conv = this.dm(db2, c2.requesterId, DEMO_BOT_ID)
          this.postMessage(db2, conv, DEMO_BOT_ID, 'text', 'Hey! Willkommen in meiner Crew 🌴 Ich hab direkt was für dich…')
          this.createBotMission(db2, c2.requesterId)
        }, 1500)
      }
      return 'pending' as const
    })
  }
  private createBotMission(db: DB, target: string) {
    const m: MissionRow = {
      id: uid(),
      creatorId: DEMO_BOT_ID,
      title: 'Sunset Run',
      description: 'Geh heute raus und schau dir den Sonnenuntergang an. Bonus: Mach ein Foto für mich!',
      type: 'relationship',
      difficulty: 'easy',
      skills: ['exploration', 'mental'],
      estMinutes: 30,
      costEstimate: null,
      budgetLimit: null,
      startsAt: null,
      deadline: null,
      lat: null,
      lng: null,
      placeName: null,
      radiusM: 100,
      completionMethod: 'creator',
      valueTarget: null,
      valueUnit: null,
      altPaths: ['Kein Sonnenuntergang sichtbar? Dann eben der schönste Himmel des Tages.'],
      imageUrl: null,
      rewardXp: this.config.rewards.easy.xp,
      rewardCredits: this.config.rewards.easy.credits,
      rewardBond: this.config.rewards.easy.bond,
      status: 'active',
      createdAt: now(),
      objectives: [
        { id: uid(), title: 'Einen Spot mit freier Sicht finden', position: 0 },
        { id: uid(), title: 'Handy weg, 5 Minuten genießen', position: 1 },
      ],
    }
    db.missions.push(m)
    db.assignments.push({
      id: uid(),
      missionId: m.id,
      assigneeId: target,
      status: 'available',
      doneObjectives: [],
      postponedUntil: null,
      acceptedAt: null,
      submittedAt: null,
      completedAt: null,
      proof: null,
      responseNote: null,
      granted: null,
    })
    this.postMessage(db, this.dm(db, DEMO_BOT_ID, target), DEMO_BOT_ID, 'mission', m.title, { missionId: m.id })
    this.notify(db, target, 'mission_new', 'Neue Mission', `Nova: ${m.title}`, { mission_id: m.id })
  }
  private acceptConnection(db: DB, c: DB['connections'][number]) {
    c.status = 'accepted'
    c.acceptedAt = now()
    this.systemMessage(db, c.requesterId, c.addresseeId, 'Ihr seid jetzt verbunden · New Allies')
    this.notify(db, c.requesterId, 'connection_accepted', 'Crew erweitert', `${this.name(db, c.addresseeId)} hat deine Anfrage angenommen`, { connection_id: c.id })
  }
  async respondConnection(connectionId: string, accept: boolean) {
    this.tx((db, me) => {
      const c = db.connections.find((x) => x.id === connectionId && x.addresseeId === me && x.status === 'pending')
      if (!c) throw new GameError('Anfrage nicht gefunden')
      if (accept) this.acceptConnection(db, c)
      else db.connections = db.connections.filter((x) => x.id !== c.id)
    })
  }
  async updateConnectionType(connectionId: string, type: ConnectionType) {
    this.tx((db, me) => {
      const c = db.connections.find((x) => x.id === connectionId && x.status === 'accepted' && (x.requesterId === me || x.addresseeId === me))
      if (!c) throw new GameError('Verbindung nicht gefunden')
      c.type = type
    })
  }
  async removeConnection(connectionId: string) {
    this.tx((db, me) => {
      const before = db.connections.length
      db.connections = db.connections.filter((x) => !(x.id === connectionId && (x.requesterId === me || x.addresseeId === me) && x.status !== 'blocked'))
      if (db.connections.length === before) throw new GameError('Verbindung nicht gefunden')
    })
  }
  async blockUser(userId: string) {
    this.tx((db, me) => {
      db.connections = db.connections.filter((c) => c !== this.connectionBetween(db, me, userId))
      db.connections.push({ id: uid(), requesterId: me, addresseeId: userId, type: 'friend', status: 'blocked', bondPoints: 0, sharedMissions: 0, createdAt: now(), acceptedAt: null })
      db.assignments.forEach((a) => {
        const m = db.missions.find((x) => x.id === a.missionId)!
        if (['completed', 'declined', 'expired', 'cancelled'].includes(a.status)) return
        if ((m.creatorId === me && a.assigneeId === userId) || (m.creatorId === userId && a.assigneeId === me)) a.status = 'cancelled'
      })
    })
  }
  async unblockUser(userId: string) {
    this.tx((db, me) => {
      db.connections = db.connections.filter((c) => !(c.requesterId === me && c.addresseeId === userId && c.status === 'blocked'))
    })
  }
  async regenerateInviteCode() {
    this.tx((db, me) => (db.profiles[me].inviteCode = inviteCode()))
  }

  // ------------------------------------------------------------------ chat
  async openConversation(otherUserId: string) {
    return this.tx((db, me) => {
      if (!this.isConnected(db, me, otherUserId) || otherUserId === me) throw new GameError('Nicht verbunden')
      return this.dm(db, me, otherUserId)
    })
  }
  async sendMessage(conversationId: string, msg: OutgoingMessage) {
    const imageUrl = msg.image ? await compressImage(msg.image, 900, 0.72) : null
    this.tx((db, me) => {
      const conv = db.conversations.find((c) => c.id === conversationId)
      if (!conv || !conv.members.some((m) => m.userId === me)) throw new GameError('Chat nicht gefunden')
      if (!conv.members.every((m) => this.isConnected(db, me, m.userId))) throw new GameError('Ihr seid nicht mehr verbunden')
      if (msg.kind === 'text' && !msg.body?.trim()) return
      if ((msg.body?.length ?? 0) > 4000) throw new GameError('Nachricht zu lang')
      this.postMessage(db, conversationId, me, msg.kind, msg.body?.trim() ?? '', { imageUrl, lat: msg.lat ?? null, lng: msg.lng ?? null })
      conv.members.find((m) => m.userId === me)!.lastReadAt = now()
      if (conv.members.some((m) => m.userId === DEMO_BOT_ID) && me !== DEMO_BOT_ID) {
        this.botLater((db2) => {
          this.postMessage(db2, conversationId, DEMO_BOT_ID, 'text', BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)])
        }, 2200 + Math.random() * 1500)
      }
    })
  }
  async markConversationRead(conversationId: string) {
    const db = this.read()
    const me = this.me()
    const member = db.conversations.find((c) => c.id === conversationId)?.members.find((m) => m.userId === me)
    if (!member) return
    member.lastReadAt = now()
    this.write(db)
    this.emit()
  }

  // ------------------------------------------------------------------ places, notifications
  async saveLocation(loc: { kind: SavedLocation['kind']; name: string; note?: string; lat: number; lng: number; connectionId?: string | null }) {
    this.tx((db, me) => {
      if (!loc.name.trim()) throw new GameError('Name fehlt')
      db.locations.push({ id: uid(), ownerId: me, kind: loc.kind, name: loc.name.trim().slice(0, 80), note: loc.note ?? '', lat: loc.lat, lng: loc.lng, connectionId: loc.connectionId ?? null, createdAt: now() })
    })
  }
  async deleteLocation(id: string) {
    this.tx((db, me) => (db.locations = db.locations.filter((l) => !(l.id === id && l.ownerId === me))))
  }
  // Demo: there is no push server, so "push" means a local system notification
  // from this browser – the same display path a real push takes on the device.
  async registerPush(sub: PushDevice) {
    localStorage.setItem(DEMO_PUSH_KEY, sub.endpoint)
  }
  async unregisterPush() {
    localStorage.removeItem(DEMO_PUSH_KEY)
  }
  async sendTestPush() {
    if (!localStorage.getItem(DEMO_PUSH_KEY)) throw new GameError('Auf diesem Gerät ist Push nicht aktiviert')
    await localPush({ title: 'Funkcheck (Demo)', body: 'So sieht eine Push-Nachricht auf diesem Gerät aus.', url: '#/', tag: 'test' })
    return 1
  }
  async markNotificationsRead(ids: string[]) {
    const db = this.read()
    const me = this.me()
    let changed = false
    db.notifications.forEach((n) => {
      if (n.userId === me && ids.includes(n.id) && !n.readAt) {
        n.readAt = now()
        changed = true
      }
    })
    if (changed) {
      this.write(db)
      this.emit()
    }
  }

  async exportData() {
    const snap = await this.load()
    return { exportedAt: now(), mode: 'demo', ...snap }
  }
  async deleteAccount() {
    DemoBackend.reset()
  }
}
