import type { Difficulty, SkillKey } from './config'
import type { QuestFrequency } from '../lib/types'

// ---------------------------------------------------------------- daily quest suggestions
export interface QuestIdea {
  title: string
  difficulty: Difficulty
  skills: SkillKey[]
  frequency: QuestFrequency
  value?: { target: number; unit: string }
}
const q = (title: string, difficulty: Difficulty, skills: SkillKey[], frequency: QuestFrequency = 'daily', value?: QuestIdea['value']): QuestIdea => ({ title, difficulty, skills, frequency, value })

export const QUEST_IDEAS: { group: string; items: QuestIdea[] }[] = [
  {
    group: 'Körper',
    items: [
      q('Schritte sammeln', 'easy', ['fitness'], 'daily', { target: 8000, unit: 'Schritte' }),
      q('Wasser trinken', 'mini', ['discipline'], 'daily', { target: 2, unit: 'Liter' }),
      q('Dehnen nach dem Aufstehen', 'mini', ['fitness'], 'daily'),
      q('Workout', 'normal', ['fitness'], 'flex'),
      q('Joggen', 'normal', ['fitness'], 'flex', { target: 3, unit: 'km' }),
      q('Treppe statt Aufzug', 'mini', ['fitness'], 'weekdays'),
      q('Obst & Gemüse essen', 'easy', ['discipline'], 'daily', { target: 5, unit: 'Portionen' }),
      q('Vor 23 Uhr ins Bett', 'easy', ['discipline', 'mental'], 'daily'),
    ],
  },
  {
    group: 'Kopf',
    items: [
      q('Lesen', 'easy', ['knowledge'], 'daily', { target: 20, unit: 'Seiten' }),
      q('Meditieren', 'mini', ['mental'], 'daily', { target: 10, unit: 'Minuten' }),
      q('Journal schreiben', 'mini', ['mental', 'creativity'], 'daily'),
      q('Vokabeln lernen', 'easy', ['knowledge'], 'daily', { target: 10, unit: 'Wörter' }),
      q('Handyfreie erste Stunde', 'easy', ['mental', 'discipline'], 'daily'),
      q('Drei Dinge Dankbarkeit', 'mini', ['mental'], 'daily'),
      q('Spaziergang ohne Kopfhörer', 'easy', ['mental', 'exploration'], 'flex'),
    ],
  },
  {
    group: 'Alltag',
    items: [
      q('Bett machen', 'mini', ['discipline'], 'daily'),
      q('10 Minuten aufräumen', 'mini', ['discipline'], 'daily'),
      q('Wochenplanung', 'easy', ['discipline'], 'weekly'),
      q('Selbst kochen', 'easy', ['creativity', 'discipline'], 'flex'),
      q('Pflanzen gießen', 'mini', ['discipline'], 'weekdays'),
      q('Ausgaben notieren', 'mini', ['discipline'], 'daily'),
    ],
  },
  {
    group: 'Crew & Kreativ',
    items: [
      q('Jemandem schreiben, der lange nichts gehört hat', 'easy', ['social'], 'weekly'),
      q('Foto des Tages', 'mini', ['creativity'], 'daily'),
      q('Instrument üben', 'easy', ['creativity', 'discipline'], 'flex', { target: 20, unit: 'Minuten' }),
      q('Zeichnen', 'easy', ['creativity'], 'flex'),
      q('Gemeinsames Abendessen', 'easy', ['social'], 'flex'),
      q('Etwas Neues ausprobieren', 'normal', ['exploration'], 'weekly'),
      q('Kompliment machen', 'mini', ['social'], 'daily'),
      q('Familie anrufen', 'easy', ['social'], 'weekly'),
      q('Gute Tat des Tages', 'mini', ['social'], 'daily'),
    ],
  },
  {
    group: 'Geld & Fokus',
    items: [
      q('Kein Spontankauf', 'easy', ['discipline'], 'daily'),
      q('Sparbetrag zurücklegen', 'mini', ['discipline'], 'weekly'),
      q('Fokus-Block ohne Handy', 'normal', ['discipline', 'knowledge'], 'weekdays', { target: 50, unit: 'Minuten' }),
      q('Top-3-Aufgaben am Morgen planen', 'mini', ['discipline'], 'weekdays'),
      q('Inbox aufräumen', 'easy', ['discipline'], 'weekly'),
      q('Etwas für den Job lernen', 'easy', ['knowledge'], 'weekdays', { target: 15, unit: 'Minuten' }),
    ],
  },
  {
    group: 'Draußen',
    items: [
      q('Sonnenlicht am Morgen', 'mini', ['mental', 'fitness'], 'daily', { target: 10, unit: 'Minuten' }),
      q('Mittagspause draußen', 'mini', ['mental', 'exploration'], 'weekdays'),
      q('Neue Straße entdecken', 'easy', ['exploration'], 'weekly'),
      q('Rad statt Bahn', 'easy', ['fitness', 'exploration'], 'flex'),
      q('Abendspaziergang', 'easy', ['fitness', 'mental'], 'daily', { target: 20, unit: 'Minuten' }),
      q('Wochenend-Ausflug', 'normal', ['exploration'], 'weekly'),
    ],
  },
]
