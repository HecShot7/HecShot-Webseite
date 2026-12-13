/**
 * Production backend: Supabase Auth, Postgres (RLS), Storage and Realtime.
 * Every game mechanic runs server-side through RPC functions; the client only
 * reads what Row Level Security allows and never writes progress values.
 */
import { EMPTY_STATS, type AchievementStats } from '../../game/achievements'
import { normalizeAvatar } from '../../game/wardrobe'
import { normalizeLook } from '../../game/look'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_CONFIG, SKILLS, type GameConfig, type SkillKey } from '../../game/config'
import { localDate } from '../../game/rules'
import type { CoupState } from '../../game/coup'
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
import { compressToBlob } from '../image'
import { OsmUnavailable, setOsmTransport } from '../osm'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

export { supabaseConfigured } from './config'

const fileId = () => crypto.randomUUID()

export class SupabaseBackend implements Backend {
  readonly kind = 'supabase' as const
  config: GameConfig = DEFAULT_CONFIG
  private sb: SupabaseClient
  private uid: string | null = null

  constructor() {
    this.sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
    if (import.meta.env.VITE_OSM_PROXY !== 'off') setOsmTransport((op, params) => this.osm(op, params))
  }

  /** OSM lookups through the cached osm-proxy edge function (falls back to the public services if it isn't deployed) */
  private async osm(op: string, params: Record<string, string>) {
    if (!this.uid) throw new OsmUnavailable()
    const { data: s } = await this.sb.auth.getSession()
    if (!s.session) throw new OsmUnavailable()
    let res: Response
    try {
      res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/osm-proxy?${new URLSearchParams({ op, ...params })}`, {
        headers: { Authorization: `Bearer ${s.session.access_token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
      })
    } catch {
      throw new OsmUnavailable()
    }
    if (res.status === 404) throw new OsmUnavailable()
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    if (!res.ok) throw new Error(body?.error ?? 'Kartendienst gerade nicht erreichbar.')
    return body
  }

  private async call<T = any>(fn: string, args: Row = {}): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args)
    if (error) throw new GameError(error.message)
    return data as T
  }
  private must<T>(res: { data: T | null; error: { message: string } | null }): T {
    if (res.error) throw new GameError(res.error.message)
    return res.data as T
  }
  private requireUid() {
    if (!this.uid) throw new GameError('Nicht angemeldet')
    return this.uid
  }

  // ------------------------------------------------------------------ session
  async currentUserId() {
    const { data } = await this.sb.auth.getSession()
    this.uid = data.session?.user.id ?? null
    return this.uid
  }
  async signUp(email: string, password: string) {
    const { data, error } = await this.sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } })
    if (error) throw new GameError(error.message)
    this.uid = data.session?.user.id ?? null
    return { needsConfirmation: !data.session }
  }
  async signIn(email: string, password: string) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password })
    if (error) throw new GameError(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch' : error.message)
    this.uid = data.user.id
  }
  async signOut() {
    await this.sb.removeAllChannels()
    await this.sb.auth.signOut()
    this.uid = null
  }

  subscribe(onChange: () => void) {
    const tables = ['messages', 'mission_assignments', 'missions', 'notifications', 'connections', 'profiles', 'conversation_members']
    let channel = this.sb.channel(`world-${this.uid}`)
    for (const table of tables) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange())
    }
    channel.subscribe()
    return () => {
      this.sb.removeChannel(channel)
    }
  }

  // ------------------------------------------------------------------ snapshot
  private async signUrls(bucket: string, paths: string[]) {
    const unique = [...new Set(paths.filter(Boolean))]
    if (!unique.length) return {} as Record<string, string>
    const { data } = await this.sb.storage.from(bucket).createSignedUrls(unique, 60 * 60)
    return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl]))
  }

  async load(): Promise<Snapshot> {
    const me = this.requireUid()
    await this.call('touch_world')
    const since = new Date(Date.now() - 62 * 864e5).toISOString().slice(0, 10)
    const [cfg, profiles, settings, conns, missions, completions, members, messages, quests, qc, goals, locs, notes, xpTx, crTx, bondTx, skills, wardrobe, earned, achStats, story, territory, coup] =
      await Promise.all([
        this.sb.from('game_config').select('value').eq('key', 'balance').maybeSingle(),
        this.sb.from('profiles').select('*'),
        this.sb.from('user_settings').select('*').eq('user_id', me).maybeSingle(),
        this.sb.from('connections').select('*'),
        this.sb.from('missions').select('*, mission_objectives(*), mission_assignments(*)').order('created_at', { ascending: false }).limit(300),
        this.sb.from('mission_completions').select('assignment_id, xp, credits, bond').limit(1000),
        this.sb.from('conversation_members').select('*'),
        this.sb.from('messages').select('*').order('created_at', { ascending: false }).limit(800),
        this.sb.from('recurring_quests').select('*').order('created_at'),
        this.sb.from('quest_completions').select('quest_id, done_on, value').gte('done_on', since),
        this.sb.from('goals').select('*').order('created_at'),
        this.sb.from('saved_locations').select('*'),
        this.sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
        this.sb.from('xp_transactions').select('*').order('created_at', { ascending: false }).limit(150),
        this.sb.from('credit_transactions').select('*').order('created_at', { ascending: false }).limit(150),
        this.sb.from('bond_transactions').select('*').order('created_at', { ascending: false }).limit(100),
        this.sb.from('player_skills').select('*').eq('user_id', me),
        this.sb.from('player_items').select('item_id').eq('user_id', me),
        this.sb.from('player_achievements').select('achievement_id, unlocked_at').eq('user_id', me).order('unlocked_at'),
        this.sb.rpc('my_achievement_stats'),
        this.sb.from('player_story').select('act').eq('user_id', me),
        this.sb.rpc('my_territory'),
        this.sb.rpc('my_coup'),
      ])
    if (cfg.data?.value) this.config = { ...DEFAULT_CONFIG, ...(cfg.data.value as GameConfig) }

    const profileRows = this.must(profiles) as Row[]
    const missionRows = this.must(missions) as Row[]
    const messageRows = (this.must(messages) as Row[]).reverse()
    const assignmentRows = missionRows.flatMap((m) => m.mission_assignments as Row[])

    const [avatarUrls, missionUrls, chatUrls] = await Promise.all([
      this.signUrls('avatars', profileRows.map((p) => p.avatar_path)),
      this.signUrls('mission-media', [...missionRows.map((m) => m.image_path), ...assignmentRows.map((a) => a.proof?.photoPath)]),
      this.signUrls('chat-media', messageRows.map((m) => m.image_path)),
    ])

    const profileMap: Record<string, Profile> = {}
    for (const p of profileRows) {
      profileMap[p.id] = {
        id: p.id,
        playerName: p.player_name,
        avatar: normalizeAvatar(p.avatar),
        look: normalizeLook(p.look),
        avatarUrl: p.avatar_path ? avatarUrls[p.avatar_path] ?? null : null,
        interests: p.interests ?? [],
        goalsNote: p.goals_note ?? '',
        xpTotal: Number(p.xp_total),
        credits: Number(p.credits),
        missionsCompleted: p.missions_completed,
        inviteCode: p.invite_code,
        onboarded: p.onboarded,
        createdAt: p.created_at,
        title: p.title ?? null,
      }
    }
    if (!profileMap[me]) throw new GameError('Profil nicht gefunden')

    const granted = new Map((this.must(completions) as Row[]).map((c) => [c.assignment_id, { xp: c.xp, credits: c.credits, bond: c.bond }]))
    const mapAssignment = (a: Row): Assignment => ({
      id: a.id,
      missionId: a.mission_id,
      assigneeId: a.assignee_id,
      status: a.status,
      doneObjectives: a.done_objectives ?? [],
      postponedUntil: a.postponed_until,
      acceptedAt: a.accepted_at,
      submittedAt: a.submitted_at,
      completedAt: a.completed_at,
      proof: a.proof ? { ...a.proof, photoUrl: a.proof.photoPath ? missionUrls[a.proof.photoPath] ?? null : null } : null,
      responseNote: a.response_note,
      granted: granted.get(a.id) ?? null,
    })
    const missionList: Mission[] = missionRows.map((m) => ({
      id: m.id,
      creatorId: m.creator_id,
      title: m.title,
      description: m.description,
      type: m.type,
      difficulty: m.difficulty,
      skills: m.skills,
      estMinutes: m.est_minutes,
      costEstimate: m.cost_estimate != null ? Number(m.cost_estimate) : null,
      budgetLimit: m.budget_limit != null ? Number(m.budget_limit) : null,
      startsAt: m.starts_at,
      deadline: m.deadline,
      lat: m.lat,
      lng: m.lng,
      placeName: m.place_name,
      radiusM: m.radius_m,
      completionMethod: m.completion_method,
      valueTarget: m.value_target != null ? Number(m.value_target) : null,
      valueUnit: m.value_unit,
      altPaths: m.alt_paths ?? [],
      imageUrl: m.image_path ? missionUrls[m.image_path] ?? null : null,
      rewardXp: m.reward_xp,
      rewardCredits: m.reward_credits,
      rewardBond: m.reward_bond,
      status: m.status,
      createdAt: m.created_at,
      objectives: ((m.mission_objectives ?? []) as Row[])
        .sort((a, b) => a.position - b.position)
        .map((o) => ({ id: o.id, title: o.title, position: o.position })),
      assignments: (m.mission_assignments as Row[]).map(mapAssignment),
    }))

    const memberRows = this.must(members) as Row[]
    const convIds = [...new Set(memberRows.filter((m) => m.user_id === me).map((m) => m.conversation_id))]
    const conversations: Conversation[] = convIds.map((id) => ({
      id,
      memberIds: memberRows.filter((m) => m.conversation_id === id).map((m) => m.user_id),
      lastReadAt: memberRows.find((m) => m.conversation_id === id && m.user_id === me)?.last_read_at ?? null,
      messages: messageRows
        .filter((m) => m.conversation_id === id)
        .map(
          (m): Message => ({
            id: m.id,
            conversationId: m.conversation_id,
            senderId: m.sender_id,
            kind: m.kind,
            body: m.body,
            missionId: m.mission_id,
            imageUrl: m.image_path ? chatUrls[m.image_path] ?? null : null,
            lat: m.lat,
            lng: m.lng,
            createdAt: m.created_at,
          }),
        ),
    }))

    const connections: Connection[] = (this.must(conns) as Row[]).map((c) => ({
      id: c.id,
      requesterId: c.requester_id,
      addresseeId: c.addressee_id,
      type: c.type,
      status: c.status,
      bondPoints: Number(c.bond_points),
      sharedMissions: c.shared_missions,
      createdAt: c.created_at,
      acceptedAt: c.accepted_at,
      otherId: c.requester_id === me ? c.addressee_id : c.requester_id,
    }))

    const qcRows = this.must(qc) as Row[]
    const questList: RecurringQuest[] = (this.must(quests) as Row[]).map((q) => ({
      id: q.id,
      ownerId: q.owner_id,
      goalId: q.goal_id,
      title: q.title,
      difficulty: q.difficulty,
      skills: q.skills,
      frequency: q.frequency,
      weekdays: q.weekdays,
      timesPerWeek: q.times_per_week,
      valueTarget: q.value_target != null ? Number(q.value_target) : null,
      valueUnit: q.value_unit,
      active: q.active,
      createdAt: q.created_at,
      completions: qcRows
        .filter((c) => c.quest_id === q.id)
        .sort((a, b) => String(b.done_on).localeCompare(a.done_on))
        .map((c) => ({ date: c.done_on, value: c.value != null ? Number(c.value) : null })),
    }))

    const s = settings.data as Row | null
    const userSettings: UserSettings = {
      sound: s?.sound ?? true,
      haptics: s?.haptics ?? true,
      notificationsEnabled: s?.notifications_enabled ?? true,
      notificationPrefs: { ...DEFAULT_PREFS, ...s?.notification_prefs },
      quietStart: s?.quiet_start?.slice(0, 5) ?? null,
      quietEnd: s?.quiet_end?.slice(0, 5) ?? null,
      timezone: s?.timezone ?? 'Europe/Berlin',
      reducedMotion: s?.reduced_motion ?? false,
      discoverable: s?.discoverable ?? true,
      acceptMissions: s?.accept_missions ?? true,
    }
    // keep the server-side day boundary in sync with the device
    const deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (s && deviceTz && s.timezone !== deviceTz) {
      void this.sb.from('user_settings').update({ timezone: deviceTz }).eq('user_id', me)
      userSettings.timezone = deviceTz
    }

    const xpRows = this.must(xpTx) as Row[]
    const today = localDate(new Date(), userSettings.timezone)
    const selfXpToday = xpRows
      .filter((t) => (t.source_type === 'self_mission' || t.source_type === 'quest') && localDate(new Date(t.created_at), userSettings.timezone) === today)
      .reduce((sum, t) => sum + t.amount, 0)
    const transactions: Transaction[] = [
      ...xpRows.map((t) => ({ id: t.id, currency: 'xp' as const, amount: t.amount, reason: t.reason, createdAt: t.created_at })),
      ...(this.must(crTx) as Row[]).map((t) => ({ id: t.id, currency: 'credits' as const, amount: t.amount, reason: t.reason, createdAt: t.created_at })),
      ...(this.must(bondTx) as Row[]).map((t) => ({ id: t.id, currency: 'bond' as const, amount: t.amount, reason: t.reason, createdAt: t.created_at })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

    const skillMap = Object.fromEntries(SKILLS.map((k) => [k, 0])) as Record<SkillKey, number>
    for (const r of this.must(skills) as Row[]) skillMap[r.skill as SkillKey] = Number(r.xp)

    return {
      me: profileMap[me],
      profiles: profileMap,
      connections,
      missions: missionList,
      conversations,
      quests: questList,
      goals: (this.must(goals) as Row[]).map((g): Goal => ({ id: g.id, ownerId: g.owner_id, title: g.title, description: g.description, skill: g.skill, createdAt: g.created_at })),
      locations: (this.must(locs) as Row[]).map(
        (l): SavedLocation => ({ id: l.id, ownerId: l.owner_id, kind: l.kind, name: l.name, note: l.note, lat: l.lat, lng: l.lng, connectionId: l.connection_id, createdAt: l.created_at }),
      ),
      notifications: (this.must(notes) as Row[]).map(
        (n): GameNotification => ({ id: n.id, type: n.type, title: n.title, body: n.body, payload: n.payload, readAt: n.read_at, createdAt: n.created_at }),
      ),
      transactions,
      skills: skillMap,
      settings: userSettings,
      selfXpToday,
      ownedItems: (this.must(wardrobe) as Row[]).map((r) => r.item_id as string),
      achievements: (this.must(earned) as Row[]).map((r) => ({ id: r.achievement_id as string, unlockedAt: r.unlocked_at as string })),
      achievementStats: { ...EMPTY_STATS, ...(this.must(achStats) as Partial<AchievementStats> | null) },
      story: (this.must(story) as Row[]).map((r) => r.act as number).sort((a, b) => a - b),
      coup: this.must(coup) as CoupState,
      territory: ((this.must(territory) as [number, number, number][] | null) ?? []).map(([i, j, n]) => [Number(i), Number(j), Number(n)]),
    }
  }

  // ------------------------------------------------------------------ profile & settings
  async updateProfile(patch: ProfilePatch) {
    const row: Row = {}
    if (patch.playerName !== undefined) row.player_name = patch.playerName.trim()
    if (patch.avatar) row.avatar = patch.avatar
    if (patch.look) row.look = normalizeLook(patch.look)
    if (patch.interests) row.interests = patch.interests
    if (patch.goalsNote !== undefined) row.goals_note = patch.goalsNote
    if (patch.onboarded !== undefined) row.onboarded = patch.onboarded
    if (patch.title !== undefined) row.title = patch.title
    this.must(await this.sb.from('profiles').update(row).eq('id', this.requireUid()))
  }
  async claimCrewCoup() {
    return (await this.call('claim_crew_coup', {})) as CoupClaim
  }
  async claimStoryAct(act: number) {
    return (await this.call('claim_story_act', { p_act: act })) as StoryClaim
  }
  async buyItem(itemId: string) {
    const r = (await this.call('buy_item', { p_item: itemId })) as { credits: number }
    return { credits: Number(r.credits) }
  }
  async uploadAvatar(file: Blob) {
    const me = this.requireUid()
    const blob = await compressToBlob(file, 512, 0.82)
    const path = `${me}/avatar-${fileId()}.jpg`
    this.must(await this.sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' }))
    const { data: old } = await this.sb.from('profiles').select('avatar_path').eq('id', me).single()
    this.must(await this.sb.from('profiles').update({ avatar_path: path }).eq('id', me))
    if (old?.avatar_path) await this.sb.storage.from('avatars').remove([old.avatar_path])
  }
  async removeAvatar() {
    const me = this.requireUid()
    const { data: old } = await this.sb.from('profiles').select('avatar_path').eq('id', me).single()
    this.must(await this.sb.from('profiles').update({ avatar_path: null }).eq('id', me))
    if (old?.avatar_path) await this.sb.storage.from('avatars').remove([old.avatar_path])
  }
  async updateSettings(patch: Partial<UserSettings>) {
    const row: Row = { updated_at: new Date().toISOString() }
    if (patch.sound !== undefined) row.sound = patch.sound
    if (patch.haptics !== undefined) row.haptics = patch.haptics
    if (patch.notificationsEnabled !== undefined) row.notifications_enabled = patch.notificationsEnabled
    if (patch.notificationPrefs) row.notification_prefs = patch.notificationPrefs
    if (patch.quietStart !== undefined) row.quiet_start = patch.quietStart
    if (patch.quietEnd !== undefined) row.quiet_end = patch.quietEnd
    if (patch.timezone) row.timezone = patch.timezone
    if (patch.reducedMotion !== undefined) row.reduced_motion = patch.reducedMotion
    if (patch.discoverable !== undefined) row.discoverable = patch.discoverable
    if (patch.acceptMissions !== undefined) row.accept_missions = patch.acceptMissions
    this.must(await this.sb.from('user_settings').update(row).eq('user_id', this.requireUid()))
  }

  // ------------------------------------------------------------------ missions
  private async uploadMissionImage(file: File | Blob) {
    const blob = await compressToBlob(file, 1280, 0.8)
    const path = `${this.requireUid()}/${fileId()}.jpg`
    this.must(await this.sb.storage.from('mission-media').upload(path, blob, { contentType: 'image/jpeg' }))
    return path
  }
  async createMission(input: MissionInput) {
    const imagePath = input.image ? await this.uploadMissionImage(input.image) : null
    const { image: _image, ...rest } = input
    return this.call<string>('create_mission', { p: { ...rest, imagePath } })
  }
  async publishMission(missionId: string) {
    await this.call('publish_mission', { p_mission: missionId })
  }
  async cancelMission(missionId: string) {
    await this.call('cancel_mission', { p_mission: missionId })
  }
  async respondMission(assignmentId: string, action: string, note?: string, until?: string) {
    await this.call('respond_mission', { p_assignment: assignmentId, p_action: action, p_note: note ?? null, p_until: until ?? null })
  }
  async toggleObjective(assignmentId: string, objectiveId: string, done: boolean) {
    await this.call('toggle_objective', { p_assignment: assignmentId, p_objective: objectiveId, p_done: done })
  }
  async submitCompletion(assignmentId: string, sub: CompletionSubmission): Promise<SubmitResult> {
    const photoPath = sub.photo ? await this.uploadMissionImage(sub.photo) : undefined
    const { photo: _photo, ...rest } = sub
    return this.call('submit_completion', { p_assignment: assignmentId, p: { ...rest, photoPath } })
  }
  async confirmCompletion(assignmentId: string, approve: boolean, note?: string) {
    return this.call('confirm_completion', { p_assignment: assignmentId, p_approve: approve, p_note: note ?? null })
  }

  // ------------------------------------------------------------------ quests & goals
  async createQuest(input: QuestInput) {
    this.must(
      await this.sb.from('recurring_quests').insert({
        owner_id: this.requireUid(),
        goal_id: input.goalId ?? null,
        title: input.title.trim(),
        difficulty: input.difficulty,
        skills: input.skills,
        frequency: input.frequency,
        weekdays: input.weekdays?.length ? input.weekdays : [1, 2, 3, 4, 5, 6, 7],
        times_per_week: input.timesPerWeek ?? 3,
        value_target: input.valueTarget ?? null,
        value_unit: input.valueUnit ?? null,
      }),
    )
  }
  async setQuestActive(questId: string, active: boolean) {
    this.must(await this.sb.from('recurring_quests').update({ active }).eq('id', questId))
  }
  async deleteQuest(questId: string) {
    this.must(await this.sb.from('recurring_quests').delete().eq('id', questId))
  }
  async completeQuest(questId: string, value?: number | null): Promise<RewardResult> {
    return this.call('complete_quest', { p_quest: questId, p_value: value ?? null })
  }
  async createGoal(title: string, description: string, skill: string | null) {
    const row = this.must(
      await this.sb.from('goals').insert({ owner_id: this.requireUid(), title: title.trim(), description, skill }).select('id').single(),
    ) as Row
    return row.id as string
  }
  async deleteGoal(goalId: string) {
    this.must(await this.sb.from('goals').delete().eq('id', goalId))
  }

  // ------------------------------------------------------------------ connections
  async requestConnection(code: string, type: ConnectionType) {
    const r = await this.call<{ status: 'pending' | 'accepted' }>('request_connection', { p_code: code, p_type: type })
    return r.status
  }
  async respondConnection(connectionId: string, accept: boolean) {
    await this.call('respond_connection', { p_connection: connectionId, p_accept: accept })
  }
  async updateConnectionType(connectionId: string, type: ConnectionType) {
    await this.call('update_connection_type', { p_connection: connectionId, p_type: type })
  }
  async removeConnection(connectionId: string) {
    await this.call('remove_connection', { p_connection: connectionId })
  }
  async blockUser(userId: string) {
    await this.call('block_user', { p_user: userId })
  }
  async unblockUser(userId: string) {
    await this.call('unblock_user', { p_user: userId })
  }
  async regenerateInviteCode() {
    await this.call('regenerate_invite_code')
  }

  // ------------------------------------------------------------------ chat
  async openConversation(otherUserId: string) {
    return this.call<string>('open_dm', { p_other: otherUserId })
  }
  async sendMessage(conversationId: string, msg: OutgoingMessage) {
    const me = this.requireUid()
    let imagePath: string | null = null
    if (msg.image) {
      const blob = await compressToBlob(msg.image, 1280, 0.78)
      imagePath = `${conversationId}/${fileId()}.jpg`
      this.must(await this.sb.storage.from('chat-media').upload(imagePath, blob, { contentType: 'image/jpeg' }))
    }
    this.must(
      await this.sb.from('messages').insert({
        conversation_id: conversationId,
        sender_id: me,
        kind: msg.kind,
        body: msg.body?.trim() ?? '',
        image_path: imagePath,
        lat: msg.lat ?? null,
        lng: msg.lng ?? null,
      }),
    )
    await this.markConversationRead(conversationId)
  }
  async markConversationRead(conversationId: string) {
    await this.sb
      .from('conversation_members')
      .update({ last_read_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .eq('user_id', this.requireUid())
  }

  // ------------------------------------------------------------------ places & notifications
  async saveLocation(loc: { kind: SavedLocation['kind']; name: string; note?: string; lat: number; lng: number; connectionId?: string | null }) {
    this.must(
      await this.sb.from('saved_locations').insert({
        owner_id: this.requireUid(),
        kind: loc.kind,
        name: loc.name.trim(),
        note: loc.note ?? '',
        lat: loc.lat,
        lng: loc.lng,
        connection_id: loc.connectionId ?? null,
      }),
    )
  }
  async deleteLocation(id: string) {
    this.must(await this.sb.from('saved_locations').delete().eq('id', id))
  }
  async markNotificationsRead(ids: string[]) {
    if (!ids.length) return
    await this.sb.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids)
  }

  // ------------------------------------------------------------------ push
  async registerPush(sub: PushDevice) {
    await this.call('register_push', { p_endpoint: sub.endpoint, p_p256dh: sub.p256dh, p_auth: sub.auth, p_device: sub.device })
  }
  async unregisterPush(endpoint: string) {
    await this.call('unregister_push', { p_endpoint: endpoint })
  }
  async sendTestPush() {
    return (await this.call('send_test_push')) as number
  }

  // ------------------------------------------------------------------ privacy
  async exportData() {
    return this.call('export_my_data')
  }
  async deleteAccount() {
    const me = this.requireUid()
    for (const bucket of ['avatars', 'mission-media']) {
      const { data } = await this.sb.storage.from(bucket).list(me, { limit: 1000 })
      if (data?.length) await this.sb.storage.from(bucket).remove(data.map((f) => `${me}/${f.name}`))
    }
    const { data: imgs } = await this.sb.from('messages').select('image_path').eq('sender_id', me).not('image_path', 'is', null)
    if (imgs?.length) await this.sb.storage.from('chat-media').remove(imgs.map((m) => m.image_path as string))
    await this.call('delete_my_account')
    await this.signOut()
  }
}

const DEFAULT_PREFS: UserSettings['notificationPrefs'] = {
  mission_new: true,
  mission_update: true,
  message: true,
  mission_complete: true,
  level_up: true,
  connection: true,
  duo_level: true,
  achievement: true,
}
