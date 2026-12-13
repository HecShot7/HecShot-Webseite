/**
 * Achievements & titles. The catalog is mirrored in `public.achievements`
 * (supabase/migrations/20261213000000_achievements.sql, parity checked by a unit test).
 * Unlocks are granted by the server, exactly once per player, from data the server
 * already owns (completions, quests, connections, …) – the client only shows progress.
 */
import type { IconName } from '../components/Icon'

export type AchievementMetric =
  | 'missions' // missions completed (any)
  | 'crewDone' // missions from someone else completed
  | 'sentDone' // missions you created that someone else completed
  | 'quests' // daily/weekly quest check-ins
  | 'questDays' // distinct days with at least one quest check-in
  | 'level'
  | 'crew' // accepted connections
  | 'duo' // best duo level
  | 'explored' // distinct spots (~200 m) where you checked in by GPS on a rewarded mission
  | 'items' // wardrobe items bought
  | 'skills' // skills with any XP (max 7)

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'legend'

export interface Achievement {
  id: string
  name: string
  description: string
  metric: AchievementMetric
  goal: number
  tier: AchievementTier
  /** one-time Credits reward */
  credits: number
  /** wearable title under the player name */
  title?: string
  icon: IconName
}

export type AchievementStats = Record<AchievementMetric, number>

export const METRICS: AchievementMetric[] = ['missions', 'crewDone', 'sentDone', 'quests', 'questDays', 'level', 'crew', 'duo', 'explored', 'items', 'skills']

export const EMPTY_STATS: AchievementStats = Object.fromEntries(METRICS.map((m) => [m, 0])) as AchievementStats

const a = (
  id: string,
  name: string,
  description: string,
  metric: AchievementMetric,
  goal: number,
  tier: AchievementTier,
  credits: number,
  icon: IconName,
  title?: string,
): Achievement => ({ id, name, description, metric, goal, tier, credits, icon, ...(title ? { title } : {}) })

export const ACHIEVEMENTS: Achievement[] = [
  // missions
  a('first-job', 'Erster Job', 'Schließe deine erste belohnte Mission ab.', 'missions', 1, 'bronze', 25, 'flag'),
  a('hustler', 'Macher', 'Schließe 10 Missionen ab.', 'missions', 10, 'bronze', 50, 'bolt', 'Macher'),
  a('professional', 'Profi', 'Schließe 25 Missionen ab.', 'missions', 25, 'silver', 100, 'target', 'Profi'),
  a('kingpin', 'Kingpin', 'Schließe 50 Missionen ab.', 'missions', 50, 'gold', 200, 'trophy', 'Kingpin'),
  a('city-legend', 'Stadtlegende', 'Schließe 100 Missionen ab.', 'missions', 100, 'gold', 400, 'star', 'Stadtlegende'),
  a('mythos', 'Mythos', 'Schließe 250 Missionen ab.', 'missions', 250, 'legend', 800, 'flame', 'Mythos'),
  // crew missions
  a('favor', 'Gefallen getan', 'Erledige eine Mission, die dir jemand geschickt hat.', 'crewDone', 1, 'bronze', 25, 'heart'),
  a('reliable', 'Verlässlich', 'Erledige 10 Missionen aus deiner Crew.', 'crewDone', 10, 'silver', 100, 'shield', 'Verlässlich'),
  a('right-hand', 'Rechte Hand', 'Erledige 50 Missionen aus deiner Crew.', 'crewDone', 50, 'gold', 300, 'crew', 'Rechte Hand'),
  a('dispatcher', 'Auftraggeber', 'Jemand erledigt eine Mission von dir.', 'sentDone', 1, 'bronze', 25, 'send'),
  a('boss', 'Boss', '10 deiner Missionen wurden erledigt.', 'sentDone', 10, 'silver', 100, 'list', 'Boss'),
  a('godfather', 'Pate', '50 deiner Missionen wurden erledigt.', 'sentDone', 50, 'gold', 300, 'trophy', 'Pate'),
  // quests
  a('routine', 'Routine', 'Hake deine erste Quest ab.', 'quests', 1, 'bronze', 15, 'check'),
  a('grinder', 'Grinder', 'Hake 50 Quests ab.', 'quests', 50, 'silver', 100, 'refresh', 'Grinder'),
  a('machine', 'Maschine', 'Hake 250 Quests ab.', 'quests', 250, 'gold', 300, 'bolt', 'Maschine'),
  a('week-one', 'Erste Woche', 'An 7 verschiedenen Tagen Quests erledigt.', 'questDays', 7, 'bronze', 50, 'calendar'),
  a('habit', 'Gewohnheitstier', 'An 30 verschiedenen Tagen Quests erledigt.', 'questDays', 30, 'silver', 150, 'flame', 'Gewohnheitstier'),
  a('iron-will', 'Eiserner Wille', 'An 100 verschiedenen Tagen Quests erledigt.', 'questDays', 100, 'gold', 400, 'shield', 'Eiserner Wille'),
  a('year-round', 'Ganzjährig', 'An 365 verschiedenen Tagen Quests erledigt.', 'questDays', 365, 'legend', 1000, 'sun', 'Unaufhaltsam'),
  // level
  a('lvl-5', 'Aufsteiger', 'Erreiche Level 5.', 'level', 5, 'bronze', 50, 'xp'),
  a('lvl-10', 'Bekanntes Gesicht', 'Erreiche Level 10.', 'level', 10, 'silver', 100, 'xp', 'Bekanntes Gesicht'),
  a('lvl-20', 'Big Shot', 'Erreiche Level 20.', 'level', 20, 'gold', 250, 'xp', 'Big Shot'),
  a('lvl-30', 'Ikone', 'Erreiche Level 30.', 'level', 30, 'legend', 500, 'star', 'Ikone'),
  // crew
  a('plus-one', 'Plus Eins', 'Verbinde dich mit deinem ersten Crew-Mitglied.', 'crew', 1, 'bronze', 25, 'link'),
  a('squad', 'Squad', 'Hab 5 Leute in deiner Crew.', 'crew', 5, 'silver', 100, 'crew', 'Squad Leader'),
  a('network', 'Netzwerker', 'Hab 10 Leute in deiner Crew.', 'crew', 10, 'gold', 200, 'share', 'Netzwerker'),
  a('duo-3', 'Eingespielt', 'Erreiche Duo-Level 3 mit jemandem.', 'duo', 3, 'bronze', 50, 'bond'),
  a('duo-5', 'Blindes Verständnis', 'Erreiche Duo-Level 5 mit jemandem.', 'duo', 5, 'silver', 150, 'bond', 'Komplize'),
  a('duo-10', 'Unzertrennlich', 'Erreiche Duo-Level 10 mit jemandem.', 'duo', 10, 'gold', 400, 'heart', 'Unzertrennlich'),
  // world
  a('pin-drop', 'Revier markiert', 'Check dich zum ersten Mal per GPS an einem Missionsort ein.', 'explored', 1, 'bronze', 25, 'pin'),
  a('local', 'Ortskundig', 'Per GPS-Check-in an 10 verschiedenen Orten gewesen.', 'explored', 10, 'silver', 150, 'compass', 'Ortskundig'),
  a('cartographer', 'Kartograf', 'Per GPS-Check-in an 25 verschiedenen Orten gewesen.', 'explored', 25, 'gold', 400, 'world', 'Kartograf'),
  // style
  a('fresh-fit', 'Neuer Look', 'Kauf dein erstes Teil im Shop.', 'items', 1, 'bronze', 15, 'coin'),
  a('drip', 'Drip', 'Besitze 10 gekaufte Teile.', 'items', 10, 'silver', 75, 'sparkle', 'Drip Lord'),
  a('collector', 'Sammler', 'Besitze 30 gekaufte Teile.', 'items', 30, 'gold', 200, 'trophy', 'Sammler'),
  // skills
  a('all-rounder', 'Allrounder', 'Sammle XP in allen 7 Skills.', 'skills', 7, 'silver', 150, 'target', 'Allrounder'),
]

export const ACHIEVEMENT: Record<string, Achievement> = Object.fromEntries(ACHIEVEMENTS.map((x) => [x.id, x]))

export const TIER_COLOR: Record<AchievementTier, string> = {
  bronze: '#FFAD76',
  silver: '#C9C6D6',
  gold: '#F2CE83',
  legend: '#F498C3',
}
export const TIER_LABEL: Record<AchievementTier, string> = { bronze: 'Bronze', silver: 'Silber', gold: 'Gold', legend: 'Legendär' }

export const METRIC_LABEL: Record<AchievementMetric, string> = {
  missions: 'Missionen',
  crewDone: 'Crew-Missionen',
  sentDone: 'Erledigte Aufträge',
  quests: 'Quests',
  questDays: 'Quest-Tage',
  level: 'Level',
  crew: 'Crew',
  duo: 'Duo-Level',
  explored: 'Erkundete Orte',
  items: 'Teile',
  skills: 'Skills',
}

/** achievements whose goal is reached by these stats */
export const reached = (stats: AchievementStats) => ACHIEVEMENTS.filter((x) => (stats[x.metric] ?? 0) >= x.goal)

export function progressOf(x: Achievement, stats: AchievementStats) {
  const have = Math.min(stats[x.metric] ?? 0, x.goal)
  return { have, goal: x.goal, ratio: x.goal ? have / x.goal : 1 }
}
