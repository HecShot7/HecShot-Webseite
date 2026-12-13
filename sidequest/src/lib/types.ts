import type { AchievementStats } from '../game/achievements'
import type { Difficulty, SkillKey } from '../game/config'
import type { AvatarConfig } from '../game/wardrobe'
import type { Look } from '../game/look'
import type { CoupState } from '../game/coup'

export type MissionType =
  | 'story'
  | 'relationship'
  | 'daily'
  | 'weekly'
  | 'exploration'
  | 'coop'
  | 'secret'
  | 'random'
  | 'personal'

export type CompletionMethod = 'self' | 'checklist' | 'photo' | 'creator' | 'gps' | 'joint' | 'value'

export type MissionStatus =
  | 'draft'
  | 'scheduled'
  | 'available'
  | 'accepted'
  | 'in_progress'
  | 'paused'
  | 'awaiting_confirmation'
  | 'completed'
  | 'declined'
  | 'expired'
  | 'cancelled'

export type ConnectionType = 'partner' | 'friend' | 'family' | 'crew'
export type ConnectionStatus = 'pending' | 'accepted' | 'blocked'

export type { AvatarConfig }

export interface Profile {
  id: string
  playerName: string
  avatar: AvatarConfig
  /** 3D fine-tuning (heritage + sliders) */
  look: Look
  avatarUrl: string | null
  interests: string[]
  goalsNote: string
  xpTotal: number
  credits: number
  missionsCompleted: number
  inviteCode: string
  onboarded: boolean
  createdAt: string
  /** worn title: id of an earned achievement that has a title */
  title: string | null
  /** true only in demo mode for the simulated partner */
  isDemoBot?: boolean
}

export interface Objective {
  id: string
  title: string
  position: number
}

export interface Mission {
  id: string
  creatorId: string
  title: string
  description: string
  type: MissionType
  difficulty: Difficulty
  skills: SkillKey[]
  estMinutes: number | null
  costEstimate: number | null
  budgetLimit: number | null
  startsAt: string | null
  deadline: string | null
  lat: number | null
  lng: number | null
  placeName: string | null
  radiusM: number
  completionMethod: CompletionMethod
  valueTarget: number | null
  valueUnit: string | null
  altPaths: string[]
  imageUrl: string | null
  rewardXp: number
  rewardCredits: number
  rewardBond: number
  status: 'draft' | 'scheduled' | 'active' | 'cancelled'
  createdAt: string
  objectives: Objective[]
  assignments: Assignment[]
}

export interface Proof {
  photoUrl?: string | null
  lat?: number
  lng?: number
  accuracy?: number
  distance?: number
  value?: number
  note?: string
}

export interface Assignment {
  id: string
  missionId: string
  assigneeId: string
  status: MissionStatus
  doneObjectives: string[]
  postponedUntil: string | null
  acceptedAt: string | null
  submittedAt: string | null
  completedAt: string | null
  proof: Proof | null
  responseNote: string | null
  /** granted rewards (after caps), present once completed */
  granted: { xp: number; credits: number; bond: number } | null
}

export interface Connection {
  id: string
  requesterId: string
  addresseeId: string
  type: ConnectionType
  status: ConnectionStatus
  bondPoints: number
  sharedMissions: number
  createdAt: string
  acceptedAt: string | null
  /** the id of the other player */
  otherId: string
}

export type MessageKind = 'text' | 'image' | 'mission' | 'location' | 'system'

export interface Message {
  id: string
  conversationId: string
  senderId: string | null
  kind: MessageKind
  body: string
  missionId: string | null
  imageUrl: string | null
  lat: number | null
  lng: number | null
  createdAt: string
}

export interface Conversation {
  id: string
  memberIds: string[]
  lastReadAt: string | null
  messages: Message[]
}

export type QuestFrequency = 'daily' | 'weekly' | 'monthly' | 'weekdays' | 'flex'

export interface RecurringQuest {
  id: string
  ownerId: string
  goalId: string | null
  title: string
  difficulty: Difficulty
  skills: SkillKey[]
  frequency: QuestFrequency
  /** weekdays: 1 = Mo … 7 = So */
  weekdays: number[]
  /** flex: times per week */
  timesPerWeek: number
  valueTarget: number | null
  valueUnit: string | null
  active: boolean
  createdAt: string
  /** recent completion dates (local YYYY-MM-DD), newest first */
  completions: { date: string; value: number | null }[]
}

export interface Goal {
  id: string
  ownerId: string
  title: string
  description: string
  skill: SkillKey | null
  createdAt: string
}

export type SavedLocationKind = 'favorite' | 'safehouse' | 'memory' | 'waypoint'

export interface SavedLocation {
  id: string
  ownerId: string
  kind: SavedLocationKind
  name: string
  note: string
  lat: number
  lng: number
  connectionId: string | null
  createdAt: string
}

export type NotificationType =
  | 'mission_new'
  | 'mission_update'
  | 'mission_complete'
  | 'level_up'
  | 'connection_request'
  | 'connection_accepted'
  | 'duo_level'
  | 'achievement'

export interface GameNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  payload: Record<string, unknown>
  readAt: string | null
  createdAt: string
}

export interface Transaction {
  id: string
  currency: 'xp' | 'credits' | 'bond'
  amount: number
  reason: string
  createdAt: string
}

export type NotificationPrefKey = 'mission_new' | 'mission_update' | 'message' | 'mission_complete' | 'level_up' | 'connection' | 'duo_level' | 'achievement'

export interface UserSettings {
  sound: boolean
  haptics: boolean
  notificationsEnabled: boolean
  notificationPrefs: Record<NotificationPrefKey, boolean>
  quietStart: string | null
  quietEnd: string | null
  timezone: string
  reducedMotion: boolean
  /** others can find you with your player code */
  discoverable: boolean
  /** your crew can send you missions */
  acceptMissions: boolean
}

export interface Snapshot {
  me: Profile
  profiles: Record<string, Profile>
  connections: Connection[]
  missions: Mission[]
  conversations: Conversation[]
  quests: RecurringQuest[]
  goals: Goal[]
  locations: SavedLocation[]
  notifications: GameNotification[]
  transactions: Transaction[]
  skills: Record<SkillKey, number>
  settings: UserSettings
  /** XP earned today from self-created content (for cap display) */
  selfXpToday: number
  /** wardrobe items the player bought */
  ownedItems: string[]
  /** earned achievements (granted by the server) and the numbers behind them */
  achievements: { id: string; unlockedAt: string }[]
  achievementStats: AchievementStats
  /** finished story acts */
  story: number[]
  /** own uncovered ~200 m blocks: [lat index, lng index, check-ins] (index × 0.002°) */
  territory: [number, number, number][]
  /** this week's crew coup (computed by the server) */
  coup: CoupState
}

export interface RewardResult {
  xp: number
  credits: number
  bond: number
  capped: boolean
  levelBefore: number
  levelAfter: number
  xpTotal: number
  duoLevelBefore?: number
  duoLevelAfter?: number
  connectionId?: string | null
  title: string
  creatorNote?: string | null
  creatorId?: string | null
}

export interface MissionInput {
  title: string
  description?: string
  type: MissionType
  difficulty: Difficulty
  skills: SkillKey[]
  recipientIds: string[]
  estMinutes?: number | null
  costEstimate?: number | null
  budgetLimit?: number | null
  startsAt?: string | null
  deadline?: string | null
  lat?: number | null
  lng?: number | null
  placeName?: string | null
  radiusM?: number | null
  completionMethod: CompletionMethod
  valueTarget?: number | null
  valueUnit?: string | null
  objectives?: string[]
  altPaths?: string[]
  image?: File | null
  asDraft?: boolean
  /** chat message this mission was created from */
  sourceConversationId?: string | null
}

export interface QuestInput {
  title: string
  difficulty: Difficulty
  skills: SkillKey[]
  frequency: QuestFrequency
  weekdays?: number[]
  timesPerWeek?: number
  goalId?: string | null
  valueTarget?: number | null
  valueUnit?: string | null
}

export interface CompletionSubmission {
  photo?: File | null
  lat?: number
  lng?: number
  accuracy?: number
  value?: number
  note?: string
  /** request a manual confirmation by the creator instead (e.g. GPS failed) */
  requestManual?: boolean
}

export type RespondAction = 'accept' | 'decline' | 'postpone' | 'start' | 'pause' | 'resume' | 'abandon'
