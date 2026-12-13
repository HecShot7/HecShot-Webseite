import type {
  AvatarConfig,
  CompletionSubmission,
  ConnectionType,
  MissionInput,
  QuestInput,
  RespondAction,
  RewardResult,
  SavedLocationKind,
  Snapshot,
  UserSettings,
} from '../types'
import type { GameConfig } from '../../game/config'
import type { Look } from '../../game/look'

export interface ProfilePatch {
  playerName?: string
  avatar?: AvatarConfig
  look?: Look
  interests?: string[]
  goalsNote?: string
  onboarded?: boolean
  /** achievement id with a title, or null to wear none */
  title?: string | null
}

export type StoryClaim = { act: number; xp: number; credits: number; levelBefore: number; levelAfter: number } | { alreadyClaimed: true }

export type CoupClaim = { xp: number; credits: number; levelBefore: number; levelAfter: number } | { alreadyClaimed: true }

export type SubmitResult = RewardResult | { status: 'awaiting_confirmation'; waitingFor?: number }

export interface OutgoingMessage {
  kind: 'text' | 'image' | 'location'
  body?: string
  image?: File
  lat?: number
  lng?: number
}

export interface Backend {
  readonly kind: 'demo' | 'supabase'
  config: GameConfig

  // session
  currentUserId(): Promise<string | null>
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>

  load(): Promise<Snapshot>
  /** called whenever data relevant to the current player changed (realtime) */
  subscribe(onChange: () => void): () => void

  updateProfile(patch: ProfilePatch): Promise<void>
  /** buys a wardrobe item with Credits (server checks price, unlocks and balance); returns the new balance */
  buyItem(itemId: string): Promise<{ credits: number }>
  /** closes a story act once its goals are met; rewards are booked by the server */
  claimStoryAct(act: number): Promise<StoryClaim>
  /** claims this week's crew coup once the shared goal is reached */
  claimCrewCoup(): Promise<CoupClaim>
  uploadAvatar(file: Blob): Promise<void>
  removeAvatar(): Promise<void>
  updateSettings(patch: Partial<UserSettings>): Promise<void>

  createMission(input: MissionInput): Promise<string>
  publishMission(missionId: string): Promise<void>
  cancelMission(missionId: string): Promise<void>
  respondMission(assignmentId: string, action: RespondAction | 'negotiate', note?: string, until?: string): Promise<void>
  toggleObjective(assignmentId: string, objectiveId: string, done: boolean): Promise<void>
  submitCompletion(assignmentId: string, submission: CompletionSubmission): Promise<SubmitResult>
  confirmCompletion(assignmentId: string, approve: boolean, note?: string): Promise<SubmitResult | { status: 'in_progress' }>

  createQuest(input: QuestInput): Promise<void>
  setQuestActive(questId: string, active: boolean): Promise<void>
  deleteQuest(questId: string): Promise<void>
  completeQuest(questId: string, value?: number | null): Promise<RewardResult>
  createGoal(title: string, description: string, skill: string | null): Promise<string>
  deleteGoal(goalId: string): Promise<void>

  requestConnection(code: string, type: ConnectionType): Promise<'pending' | 'accepted'>
  respondConnection(connectionId: string, accept: boolean): Promise<void>
  updateConnectionType(connectionId: string, type: ConnectionType): Promise<void>
  removeConnection(connectionId: string): Promise<void>
  blockUser(userId: string): Promise<void>
  unblockUser(userId: string): Promise<void>
  regenerateInviteCode(): Promise<void>

  openConversation(otherUserId: string): Promise<string>
  sendMessage(conversationId: string, msg: OutgoingMessage): Promise<void>
  markConversationRead(conversationId: string): Promise<void>

  saveLocation(loc: { kind: SavedLocationKind; name: string; note?: string; lat: number; lng: number; connectionId?: string | null }): Promise<void>
  deleteLocation(id: string): Promise<void>

  markNotificationsRead(ids: string[]): Promise<void>

  /** Web Push: this device's subscription, stored server-side for the dispatcher */
  registerPush(sub: PushDevice): Promise<void>
  unregisterPush(endpoint: string): Promise<void>
  /** sends a test push to all of the player's devices; returns how many */
  sendTestPush(): Promise<number>

  exportData(): Promise<unknown>
  deleteAccount(): Promise<void>
}

export interface PushDevice {
  endpoint: string
  p256dh: string
  auth: string
  device: string
}

export class GameError extends Error {}
