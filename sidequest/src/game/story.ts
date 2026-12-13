/**
 * Story campaign: five acts told by Juno, a fictional fixer. Every goal is a
 * metric the server already owns (see achievement_stats), so an act can only be
 * finished by real progress. Rewards are booked by claim_story_act exactly once.
 *
 * Mirrored in supabase/migrations/20261217000000_story.sql (checked by story.test.ts).
 */
import type { AchievementMetric, AchievementStats } from './achievements'

export interface StoryGoal {
  metric: AchievementMetric
  goal: number
  label: string
  /** where the player can work on it */
  route: string
  cta: string
}

export interface StoryAct {
  n: number
  title: string
  /** short teaser shown on the card */
  tagline: string
  /** Juno's messages when the act starts */
  intro: string[]
  /** Juno's messages after the act is closed */
  outro: string[]
  goals: StoryGoal[]
  xp: number
  credits: number
  /** what the act stands for in real life */
  theme: string
}

export const CONTACT = { name: 'Juno', role: 'Fixerin' }

export const ACTS: StoryAct[] = [
  {
    n: 1,
    title: 'Ankunft',
    tagline: 'Neu in der Stadt. Niemand kennt deinen Namen – noch.',
    theme: 'Anfangen',
    intro: [
      'Hey. Du bist neu hier, oder? Sieht man.',
      'Ich bin Juno. Ich bringe Leute dahin, wo sie hinwollen. In dieser Stadt zählt kein Geld, sondern Ruf – und Ruf bekommst du nur durch Taten.',
      'Fang klein an: eine Mission, ein Ort, eine Person, die dir den Rücken freihält.',
    ],
    outro: ['Nicht schlecht für den ersten Tag.', 'Die Leute fangen an, über dich zu reden. Bleib dran – jetzt wird es ernst.'],
    goals: [
      { metric: 'missions', goal: 1, label: 'Schließe deine erste Mission ab', route: 'board', cta: 'Auftragsbrett' },
      { metric: 'explored', goal: 1, label: 'Check dich per GPS an einem echten Ort ein', route: 'world', cta: 'Zur Karte' },
      { metric: 'crew', goal: 1, label: 'Hol dir dein erstes Crew-Mitglied', route: 'crew', cta: 'Crew' },
    ],
    xp: 100,
    credits: 150,
  },
  {
    n: 2,
    title: 'Routine ist eine Waffe',
    tagline: 'Wer jeden Tag auftaucht, gewinnt am Ende.',
    theme: 'Gewohnheiten',
    intro: [
      'Weißt du, was die Großen von allen anderen unterscheidet? Sie tauchen auf. Jeden Tag. Auch wenn keiner zuschaut.',
      'Bau dir Routinen. Trainiere verschiedene Skills. Ich will sehen, dass du es ernst meinst.',
    ],
    outro: ['Drei Tage, fünf Quests – und du hast es durchgezogen.', 'Merkst du was? Das bist nicht mehr der Mensch, der hier angekommen ist.'],
    goals: [
      { metric: 'quests', goal: 5, label: 'Hake 5 Quests ab', route: 'quests', cta: 'Quests' },
      { metric: 'questDays', goal: 3, label: 'An 3 verschiedenen Tagen Quests erledigen', route: 'quests', cta: 'Quests' },
      { metric: 'skills', goal: 3, label: 'Sammle XP in 3 verschiedenen Skills', route: 'board', cta: 'Auftragsbrett' },
    ],
    xp: 200,
    credits: 250,
  },
  {
    n: 3,
    title: 'Leute, auf die man zählt',
    tagline: 'Allein bist du schnell. Zusammen kommst du weit.',
    theme: 'Beziehungen',
    intro: [
      'Allein kommst du bis hierhin. Weiter nicht.',
      'Erledige Jobs für deine Leute – und gib ihnen welche. Respekt wächst nur in beide Richtungen.',
    ],
    outro: ['Deine Crew vertraut dir. Das kann man nicht kaufen.', 'Und jetzt? Jetzt holen wir uns die Straßen.'],
    goals: [
      { metric: 'crewDone', goal: 3, label: 'Erledige 3 Missionen von deiner Crew', route: 'phone', cta: 'Chats' },
      { metric: 'sentDone', goal: 3, label: '3 deiner Missionen werden von anderen erledigt', route: 'new', cta: 'Mission schicken' },
      { metric: 'duo', goal: 2, label: 'Erreiche Duo-Level 2 mit jemandem', route: 'crew', cta: 'Crew' },
    ],
    xp: 300,
    credits: 400,
  },
  {
    n: 4,
    title: 'Dein Revier',
    tagline: 'Jede Straße, die du kennst, gehört ein Stück weit dir.',
    theme: 'Rausgehen',
    intro: [
      'Die meisten Menschen kennen von ihrer Stadt nur den Weg zur Arbeit. Traurig, oder?',
      'Deck die Karte auf. Geh an Orte, an denen du nie warst. Jeder Check-in macht einen Block zu deinem Revier.',
    ],
    outro: ['Schau dir die Karte an. Das ist jetzt dein Revier.', 'Du bist kein Gast mehr hier. Du bist ein Teil dieser Stadt.'],
    goals: [
      { metric: 'explored', goal: 8, label: 'Decke 8 Blocks deines Reviers auf', route: 'world', cta: 'Zur Karte' },
      { metric: 'missions', goal: 20, label: 'Schließe 20 Missionen ab', route: 'board', cta: 'Auftragsbrett' },
      { metric: 'level', goal: 8, label: 'Erreiche Level 8', route: 'player', cta: 'Profil' },
    ],
    xp: 450,
    credits: 600,
  },
  {
    n: 5,
    title: 'Ruf der Stadt',
    tagline: 'Jetzt kennen sie deinen Namen.',
    theme: 'Durchhalten',
    intro: [
      'Letzter Akt. Ich sag dir, wie es läuft: Drei Wochen dranbleiben. Eine Crew, die blind funktioniert. Eine Stadt, die du kennst wie deine Westentasche.',
      'Danach erzähle ich dir, wer ich wirklich bin.',
    ],
    outro: [
      'Du hast es geschafft. Die Stadt kennt deinen Namen.',
      'Und ich? Ich bin die Version von dir, die du werden wolltest, als du hier angekommen bist.',
      'Ab jetzt brauchst du mich nicht mehr. Schreib deine eigene Story. – J.',
    ],
    goals: [
      { metric: 'questDays', goal: 21, label: 'An 21 verschiedenen Tagen Quests erledigen', route: 'quests', cta: 'Quests' },
      { metric: 'duo', goal: 5, label: 'Erreiche Duo-Level 5 mit jemandem', route: 'crew', cta: 'Crew' },
      { metric: 'explored', goal: 20, label: 'Decke 20 Blocks deines Reviers auf', route: 'world', cta: 'Zur Karte' },
    ],
    xp: 700,
    credits: 1000,
  },
]

export const ACT = Object.fromEntries(ACTS.map((a) => [a.n, a])) as Record<number, StoryAct>

export const goalDone = (g: StoryGoal, s: AchievementStats) => (s[g.metric] ?? 0) >= g.goal
export const actReady = (a: StoryAct, s: AchievementStats) => a.goals.every((g) => goalDone(g, s))

/** the act the player is working on (null when the campaign is finished) */
export function currentAct(done: readonly number[]): StoryAct | null {
  return ACTS.find((a) => !done.includes(a.n)) ?? null
}
