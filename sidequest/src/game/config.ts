/**
 * Central balancing config. The production values live in the database table
 * `game_config` (see supabase/migrations) and are loaded at runtime; these
 * defaults are identical and are used by the demo mode and as a fallback.
 */
export const DIFFICULTIES = ['mini', 'easy', 'normal', 'hard', 'epic', 'legendary'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const SKILLS = ['fitness', 'mental', 'knowledge', 'creativity', 'exploration', 'discipline', 'social'] as const
export type SkillKey = (typeof SKILLS)[number]

export interface GameConfig {
  rewards: Record<Difficulty, { xp: number; credits: number; bond: number }>
  /** XP needed to go from level n to n+1 = round(base * n^exponent) */
  levelCurve: { base: number; exponent: number }
  /** Bond needed to go from duo level n to n+1 = round(base * n^exponent) */
  bondCurve: { base: number; exponent: number }
  skillCurve: { base: number; exponent: number }
  ranks: { minLevel: number; name: string }[]
  duoRanks: { minLevel: number; name: string }[]
  caps: {
    /** max XP per day from missions a player created for themself (incl. daily quests) */
    selfXpPerDay: number
    /** max rewarded missions per day from the same creator */
    peerMissionsPerCreatorPerDay: number
    /** max rewarded self-made missions per day (only these count as progress) */
    selfMissionsPerDay: number
    /** max rewarded quest check-ins per day */
    questsPerDay: number
    /** max new missions a player may create per day */
    missionsCreatedPerDay: number
    /** highest difficulty a player may assign to themself */
    maxSelfDifficulty: Difficulty
    /** highest difficulty for recurring quests */
    maxQuestDifficulty: Difficulty
  }
  /** bonus multiplier for bond when a mission was completed together (joint) */
  coopBondMultiplier: number
  gps: { defaultRadius: number; minRadius: number; maxRadius: number; maxAccuracyBonus: number }
}

export const DEFAULT_CONFIG: GameConfig = {
  rewards: {
    mini: { xp: 20, credits: 10, bond: 2 },
    easy: { xp: 50, credits: 25, bond: 5 },
    normal: { xp: 100, credits: 50, bond: 10 },
    hard: { xp: 200, credits: 100, bond: 20 },
    epic: { xp: 400, credits: 200, bond: 40 },
    legendary: { xp: 750, credits: 375, bond: 75 },
  },
  levelCurve: { base: 100, exponent: 1.25 },
  bondCurve: { base: 40, exponent: 1.2 },
  skillCurve: { base: 60, exponent: 1.3 },
  ranks: [
    { minLevel: 1, name: 'Rookie' },
    { minLevel: 5, name: 'Hustler' },
    { minLevel: 12, name: 'Rising Star' },
    { minLevel: 20, name: 'High Roller' },
    { minLevel: 30, name: 'Vice Legend' },
    { minLevel: 50, name: 'Main Character' },
  ],
  duoRanks: [
    { minLevel: 1, name: 'New Allies' },
    { minLevel: 3, name: 'Dynamic Duo' },
    { minLevel: 6, name: 'Partners in Crime' },
    { minLevel: 10, name: 'Dream Team' },
    { minLevel: 15, name: 'Unstoppable' },
  ],
  caps: {
    selfXpPerDay: 600,
    peerMissionsPerCreatorPerDay: 8,
    selfMissionsPerDay: 5,
    questsPerDay: 12,
    missionsCreatedPerDay: 40,
    maxSelfDifficulty: 'hard',
    maxQuestDifficulty: 'normal',
  },
  coopBondMultiplier: 1.5,
  gps: { defaultRadius: 100, minRadius: 25, maxRadius: 2000, maxAccuracyBonus: 50 },
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  mini: 'Mini',
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
  epic: 'Epic',
  legendary: 'Legendary',
}

export const SKILL_LABEL: Record<SkillKey, string> = {
  fitness: 'Fitness',
  mental: 'Mental Balance',
  knowledge: 'Knowledge',
  creativity: 'Creativity',
  exploration: 'Exploration',
  discipline: 'Discipline',
  social: 'Social',
}

export const INTERESTS = [
  { key: 'fitness', label: 'Fitness' },
  { key: 'travel', label: 'Reisen' },
  { key: 'relationship', label: 'Beziehung' },
  { key: 'nutrition', label: 'Ernährung' },
  { key: 'productivity', label: 'Produktivität' },
  { key: 'relax', label: 'Entspannung' },
  { key: 'adventure', label: 'Abenteuer' },
  { key: 'creativity', label: 'Kreativität' },
  { key: 'growth', label: 'Persönliche Entwicklung' },
] as const
