/**
 * The mission board ("Auftragsbrett"): ready-made missions players can take on
 * themselves or send to their crew, plus suggestions for daily quests and the
 * kinds of real places (hotspots) missions can happen at.
 *
 * These are only templates for the editor – rewards are still calculated by the
 * server from difficulty and confirmation method, exactly like a hand-written mission.
 */
import type { Difficulty, SkillKey } from './config'
import type { CompletionMethod, MissionType, QuestFrequency } from '../lib/types'

// ---------------------------------------------------------------- hotspots (real places, from OpenStreetMap)
export type SpotCat = 'cafe' | 'park' | 'viewpoint' | 'museum' | 'gym' | 'water' | 'food' | 'bar' | 'library' | 'market' | 'culture' | 'sport' | 'sight'

export const SPOT: Record<SpotCat, { label: string; icon: string; color: string; /** Overpass filters, OR-ed */ osm: string[] }> = {
  cafe: { label: 'Café', icon: 'coffee', color: '#FFAD76', osm: ['["amenity"="cafe"]'] },
  park: { label: 'Park', icon: 'tree', color: '#80D5AF', osm: ['["leisure"="park"]["name"]', '["leisure"="garden"]["name"]'] },
  viewpoint: { label: 'Aussichtspunkt', icon: 'mountain', color: '#F2CE83', osm: ['["tourism"="viewpoint"]'] },
  museum: { label: 'Museum & Galerie', icon: 'museum', color: '#A18AFF', osm: ['["tourism"="museum"]', '["tourism"="gallery"]'] },
  gym: { label: 'Fitness', icon: 'dumbbell', color: '#F498C3', osm: ['["leisure"="fitness_centre"]', '["leisure"="fitness_station"]', '["leisure"="climbing"]'] },
  water: { label: 'Baden & Wasser', icon: 'waves', color: '#5FD3E8', osm: ['["natural"="beach"]', '["leisure"="swimming_area"]', '["amenity"="public_bath"]', '["leisure"="water_park"]', '["leisure"="sports_centre"]["sport"="swimming"]'] },
  food: { label: 'Restaurant', icon: 'utensils', color: '#ff9b8a', osm: ['["amenity"="restaurant"]["name"]', '["amenity"="ice_cream"]'] },
  bar: { label: 'Bar', icon: 'cocktail', color: '#F498C3', osm: ['["amenity"="bar"]', '["amenity"="pub"]', '["amenity"="biergarten"]'] },
  library: { label: 'Bibliothek & Bücher', icon: 'book', color: '#8fd9e8', osm: ['["amenity"="library"]', '["shop"="books"]'] },
  market: { label: 'Markt', icon: 'bag', color: '#F2CE83', osm: ['["amenity"="marketplace"]', '["shop"="second_hand"]'] },
  culture: { label: 'Kino & Bühne', icon: 'ticket', color: '#c7a3ff', osm: ['["amenity"="cinema"]', '["amenity"="theatre"]', '["amenity"="arts_centre"]'] },
  sport: { label: 'Sportplatz', icon: 'ball', color: '#80D5AF', osm: ['["leisure"="pitch"]["sport"~"basketball|table_tennis|beachvolleyball|boules"]', '["leisure"="skatepark"]', '["leisure"="track"]["sport"="running"]'] },
  sight: { label: 'Sehenswürdigkeit', icon: 'star', color: '#F2CE83', osm: ['["tourism"="attraction"]', '["historic"="monument"]', '["historic"="castle"]'] },
}
export const SPOT_CATS = Object.keys(SPOT) as SpotCat[]

// ---------------------------------------------------------------- mission templates
export type BoardCat =
  | 'duo' | 'fitness' | 'explore' | 'food' | 'creative' | 'mind' | 'learn' | 'social' | 'home' | 'challenge'
  | 'adventure' | 'nature' | 'night' | 'travel' | 'money' | 'good' | 'family'

export const BOARD: Record<BoardCat, { label: string; icon: string; color: string; blurb: string }> = {
  duo: { label: 'Zu zweit', icon: 'heart', color: '#F498C3', blurb: 'Dates, Rituale und gemeinsame Abenteuer' },
  explore: { label: 'Entdecken', icon: 'compass', color: '#80D5AF', blurb: 'Raus in die offene Welt' },
  fitness: { label: 'Fitness', icon: 'bolt', color: '#FFAD76', blurb: 'Bewegung, die sich nach Spiel anfühlt' },
  food: { label: 'Essen & Trinken', icon: 'utensils', color: '#ff9b8a', blurb: 'Kochen, probieren, genießen' },
  creative: { label: 'Kreativ', icon: 'sparkle', color: '#A18AFF', blurb: 'Fotos, Musik, Selbstgemachtes' },
  mind: { label: 'Kopf & Balance', icon: 'moon', color: '#8fd9e8', blurb: 'Runterkommen und auftanken' },
  learn: { label: 'Neues lernen', icon: 'book', color: '#F2CE83', blurb: 'Skills freischalten im echten Leben' },
  social: { label: 'Crew & Social', icon: 'crew', color: '#c7a3ff', blurb: 'Leute treffen, Gutes tun' },
  home: { label: 'Alltag meistern', icon: 'home', color: '#80D5AF', blurb: 'Side Quests für Zuhause' },
  challenge: { label: 'Challenges', icon: 'flame', color: '#F2CE83', blurb: 'Größere Brocken für echte XP' },
  adventure: { label: 'Mutproben', icon: 'target', color: '#ff7a8a', blurb: 'Raus aus der Komfortzone' },
  nature: { label: 'Natur & Outdoor', icon: 'tree', color: '#80D5AF', blurb: 'Wald, Wasser, Wetter' },
  night: { label: 'Nightlife', icon: 'cocktail', color: '#c7a3ff', blurb: 'Wenn die Stadt leuchtet' },
  travel: { label: 'Reisen', icon: 'route', color: '#5FD3E8', blurb: 'Kurztrips und große Pläne' },
  money: { label: 'Geld & Karriere', icon: 'coin', color: '#F2CE83', blurb: 'Level-ups für Konto und Job' },
  good: { label: 'Gutes tun', icon: 'sun', color: '#FFAD76', blurb: 'Kleine Taten, großer Impact' },
  family: { label: 'Familie & Freunde', icon: 'smile', color: '#F498C3', blurb: 'Für die Menschen, die zählen' },
}
export const BOARD_CATS = Object.keys(BOARD) as BoardCat[]

export interface Activity {
  id: string
  cat: BoardCat
  title: string
  desc: string
  type: MissionType
  difficulty: Difficulty
  skills: SkillKey[]
  method: CompletionMethod
  objectives?: string[]
  value?: { target: number; unit: string }
  minutes?: number
  /** fits hotspots of this kind */
  spot?: SpotCat
  /** 'duo' = only makes sense with someone; 'solo' = a personal mission */
  who: 'any' | 'duo' | 'solo'
}

type Opt = Partial<Omit<Activity, 'id' | 'cat' | 'title' | 'desc'>>
const DEF: Record<BoardCat, Pick<Activity, 'type' | 'skills' | 'who'>> = {
  duo: { type: 'relationship', skills: ['social'], who: 'duo' },
  explore: { type: 'exploration', skills: ['exploration'], who: 'any' },
  fitness: { type: 'personal', skills: ['fitness'], who: 'any' },
  food: { type: 'personal', skills: ['creativity'], who: 'any' },
  creative: { type: 'personal', skills: ['creativity'], who: 'any' },
  mind: { type: 'personal', skills: ['mental'], who: 'solo' },
  learn: { type: 'personal', skills: ['knowledge'], who: 'any' },
  social: { type: 'coop', skills: ['social'], who: 'any' },
  home: { type: 'personal', skills: ['discipline'], who: 'any' },
  challenge: { type: 'weekly', skills: ['discipline'], who: 'any' },
  adventure: { type: 'exploration', skills: ['exploration', 'mental'], who: 'any' },
  nature: { type: 'exploration', skills: ['exploration', 'fitness'], who: 'any' },
  night: { type: 'coop', skills: ['social'], who: 'any' },
  travel: { type: 'story', skills: ['exploration'], who: 'any' },
  money: { type: 'personal', skills: ['discipline', 'knowledge'], who: 'solo' },
  good: { type: 'personal', skills: ['social'], who: 'any' },
  family: { type: 'relationship', skills: ['social'], who: 'any' },
}
const a = (cat: BoardCat, id: string, title: string, desc: string, o: Opt = {}): Activity => ({
  id,
  cat,
  title,
  desc,
  difficulty: 'normal',
  method: o.spot ? 'gps' : o.objectives ? 'checklist' : o.value ? 'value' : 'self',
  ...DEF[cat],
  ...o,
})

export const ACTIVITIES: Activity[] = [
  // ---- zu zweit
  a('duo', 'duo-sunset', 'Sunset-Spot', 'Sucht euch einen Ort mit Blick nach Westen und schaut gemeinsam die Sonne untergehen. Handys weg, bis sie weg ist.', { spot: 'viewpoint', difficulty: 'easy', minutes: 60 }),
  a('duo', 'duo-cafe', 'Kaffee-Date ohne Handy', 'Ein Café, das ihr beide noch nicht kennt. Die Handys bleiben in der Tasche, bis die Tassen leer sind.', { spot: 'cafe', difficulty: 'easy', minutes: 60 }),
  a('duo', 'duo-picnic', 'Picknick-Operation', 'Packt einen Korb mit Lieblingssnacks, eine Decke und Musik – und erobert einen Park.', { spot: 'park', objectives: ['Snacks besorgen', 'Decke & Musik einpacken', 'Platz im Park erobern', 'Foto vom Picknick'], minutes: 120 }),
  a('duo', 'duo-cook', 'Kochduell', 'Gleiche Zutaten, zwei Köche. Jeder macht einen Gang, ihr bewertet euch gegenseitig.', { difficulty: 'normal', skills: ['creativity', 'social'], method: 'photo', minutes: 90 }),
  a('duo', 'duo-mystery', 'Mystery Date', 'Eine Person plant alles, die andere weiß nur Uhrzeit und Dresscode.', { difficulty: 'hard', method: 'creator', minutes: 180 }),
  a('duo', 'duo-museum', 'Kunstkritiker', 'Geht ins Museum, jeder sucht das seltsamste Werk aus und hält eine 1-Minuten-Rede dazu.', { spot: 'museum', skills: ['knowledge', 'social'], minutes: 120 }),
  a('duo', 'duo-letters', 'Briefe an euch', 'Schreibt euch gegenseitig einen echten Brief. Übergabe persönlich.', { difficulty: 'easy', skills: ['creativity', 'social'], method: 'joint' }),
  a('duo', 'duo-stars', 'Sternenjagd', 'Fahrt raus aus dem Licht der Stadt und zählt Sternschnuppen – oder wenigstens Sterne.', { difficulty: 'normal', skills: ['exploration', 'social'], minutes: 120 }),
  a('duo', 'duo-dance', 'Küchen-Disco', 'Drei Songs, volle Lautstärke, Küche als Tanzfläche. Kein Talent nötig.', { difficulty: 'mini', minutes: 15 }),
  a('duo', 'duo-photowalk', 'Fotowalk zu zweit', 'Jeder fotografiert den anderen an 5 Orten. Am Ende wählt ihr das beste Bild.', { difficulty: 'easy', skills: ['creativity'], method: 'photo', minutes: 90 }),
  a('duo', 'duo-swim', 'Ab ins Wasser', 'Badesee, Freibad oder Strand – Hauptsache zusammen nass werden.', { spot: 'water', skills: ['fitness', 'social'], minutes: 150 }),
  a('duo', 'duo-bar', 'Neue Bar, neuer Drink', 'Eine Bar, in der ihr noch nie wart. Jeder bestellt etwas, das er noch nie probiert hat.', { spot: 'bar', difficulty: 'easy', minutes: 90 }),
  a('duo', 'duo-questions', '36 Fragen', 'Stellt euch abwechselnd tiefe Fragen. Ehrliche Antworten, keine Bewertung.', { difficulty: 'easy', skills: ['social', 'mental'], minutes: 45 }),
  a('duo', 'duo-throwback', 'Throwback-Abend', 'Eure alten Fotos durchgehen und an den ersten gemeinsamen Ort zurückkehren.', { difficulty: 'normal', method: 'joint', minutes: 120 }),
  a('duo', 'duo-breakfast', 'Frühstück ans Bett', 'Überraschungsfrühstück, inklusive frisch gepresstem Saft.', { difficulty: 'easy', method: 'creator', minutes: 40 }),
  a('duo', 'duo-cinema', 'Blind Movie', 'Kino, aber ihr nehmt den Film, der als Nächstes startet – egal welcher.', { spot: 'culture', difficulty: 'easy', minutes: 150 }),

  // ---- entdecken
  a('explore', 'ex-new-district', 'Neues Viertel', 'Fahr in einen Stadtteil, in dem du noch nie warst, und lauf eine Stunde ohne Plan herum.', { difficulty: 'normal', minutes: 90 }),
  a('explore', 'ex-viewpoint', 'Über den Dächern', 'Finde den höchsten frei zugänglichen Punkt in deiner Nähe.', { spot: 'viewpoint', minutes: 60 }),
  a('explore', 'ex-sight', 'Tourist im eigenen Ort', 'Besuch eine Sehenswürdigkeit, an der du immer nur vorbeigehst.', { spot: 'sight', difficulty: 'easy', minutes: 60 }),
  a('explore', 'ex-last-stop', 'Endstation', 'Steig in eine Bahn und fahr bis zur Endstation. Erkunde, was dort ist.', { difficulty: 'normal', minutes: 150 }),
  a('explore', 'ex-sunrise', 'Sunrise Mission', 'Sei bei Sonnenaufgang draußen an einem Ort mit Aussicht.', { spot: 'viewpoint', difficulty: 'hard', skills: ['exploration', 'discipline'], minutes: 90 }),
  a('explore', 'ex-park', 'Park-Safari', 'Erkunde einen Park komplett – jede Ecke, jeder Weg.', { spot: 'park', difficulty: 'easy', minutes: 60 }),
  a('explore', 'ex-market', 'Marktbummel', 'Geh über einen Markt und probier drei Dinge, die du nicht kennst.', { spot: 'market', difficulty: 'easy', skills: ['exploration', 'creativity'], minutes: 60 }),
  a('explore', 'ex-microadventure', 'Mikroabenteuer', 'Eine Nacht draußen schlafen – Balkon, Garten oder Zeltplatz zählt.', { difficulty: 'hard', minutes: 600 }),
  a('explore', 'ex-street-art', 'Street-Art-Jagd', 'Fotografiere 10 verschiedene Graffitis oder Murals.', { difficulty: 'normal', skills: ['exploration', 'creativity'], method: 'photo', minutes: 90 }),
  a('explore', 'ex-lake', 'Wasserweg', 'Folge einem Fluss, Kanal oder Seeufer so weit du magst.', { spot: 'water', difficulty: 'easy', minutes: 90 }),
  a('explore', 'ex-daytrip', 'Tagesausflug', 'Ein Ort im Umkreis von 100 km, an dem du noch nie warst.', { difficulty: 'epic', objectives: ['Ziel auswählen', 'Hinfahren', 'Lokale Spezialität probieren', 'Foto am Wahrzeichen'], minutes: 480 }),
  a('explore', 'ex-no-maps', 'Ohne Navi', 'Finde ein Ziel in deiner Stadt nur mit Schildern und Fragen – kein Navi.', { difficulty: 'normal', skills: ['exploration', 'social'], minutes: 60 }),
  a('explore', 'ex-library', 'Geheimtipp Bibliothek', 'Besuch eine Bibliothek, such dir ein zufälliges Regal und lies 20 Seiten.', { spot: 'library', difficulty: 'easy', skills: ['exploration', 'knowledge'], minutes: 45 }),
  a('explore', 'ex-bike', 'Zwei Räder, ein Ziel', 'Eine Radtour zu einem Ort, den du sonst mit Bahn oder Auto erreichst.', { difficulty: 'normal', skills: ['exploration', 'fitness'], value: { target: 15, unit: 'km' } }),
  a('explore', 'ex-food-street', 'Weltreise in einer Straße', 'Iss in einer Straße drei kleine Gerichte aus drei Ländern.', { spot: 'food', difficulty: 'normal', skills: ['exploration'], objectives: ['Land 1', 'Land 2', 'Land 3'] }),

  // ---- fitness
  a('fitness', 'fit-5k', 'Die 5-km-Runde', 'Lauf oder geh 5 Kilometer am Stück.', { value: { target: 5, unit: 'km' }, minutes: 40 }),
  a('fitness', 'fit-steps', '10.000 Schritte', 'Der Klassiker. Zähl selbst – Treppen statt Aufzug helfen.', { difficulty: 'easy', value: { target: 10000, unit: 'Schritte' } }),
  a('fitness', 'fit-outdoor-gym', 'Outdoor-Workout', 'Such dir einen Trimm-dich-Pfad oder Calisthenics-Park und trainier 30 Minuten.', { spot: 'gym', minutes: 40 }),
  a('fitness', 'fit-swim', '1 km Schwimmen', 'Bahnen ziehen, bis der Kilometer voll ist.', { spot: 'water', difficulty: 'hard', minutes: 60 }),
  a('fitness', 'fit-stairs', 'Treppen-Boss', 'Lauf 20 Stockwerke Treppen – egal wo.', { difficulty: 'normal', value: { target: 20, unit: 'Stockwerke' } }),
  a('fitness', 'fit-yoga', 'Yoga im Park', '30 Minuten Yoga oder Stretching unter freiem Himmel.', { spot: 'park', difficulty: 'easy', skills: ['fitness', 'mental'], minutes: 30 }),
  a('fitness', 'fit-pushups', 'Liegestütz-Leiter', 'Steigere dich in einer Woche: 1 Satz mehr pro Tag.', { difficulty: 'normal', skills: ['fitness', 'discipline'], value: { target: 100, unit: 'Liegestütze' } }),
  a('fitness', 'fit-court', 'Ballsport-Pickup', 'Geh auf einen Basketball- oder Tischtennisplatz und spiel mit, wer da ist.', { spot: 'sport', skills: ['fitness', 'social'], minutes: 60 }),
  a('fitness', 'fit-hike', 'Gipfelsturm', 'Eine Wanderung mit mindestens 300 Höhenmetern.', { difficulty: 'hard', skills: ['fitness', 'exploration'], value: { target: 300, unit: 'Höhenmeter' } }),
  a('fitness', 'fit-new-sport', 'Neue Sportart', 'Probetraining in einer Sportart, die du noch nie gemacht hast.', { difficulty: 'normal', skills: ['fitness', 'exploration'] }),
  a('fitness', 'fit-bike-commute', 'Mit dem Rad zur Arbeit', 'Eine Woche lang jeden Arbeitsweg mit dem Rad.', { type: 'weekly', difficulty: 'hard', skills: ['fitness', 'discipline'], value: { target: 5, unit: 'Tage' } }),
  a('fitness', 'fit-climb', 'Ab an die Wand', 'Ein Abend in der Kletter- oder Boulderhalle.', { spot: 'gym', difficulty: 'normal', minutes: 120 }),
  a('fitness', 'fit-plank', 'Plank-Rekord', 'Halte die Plank so lange du kannst – und schlag deinen Rekord.', { difficulty: 'mini', value: { target: 120, unit: 'Sekunden' } }),
  a('fitness', 'fit-dance', 'Tanzkurs-Probe', 'Eine Probestunde Tanzen – Salsa, Hip-Hop, egal.', { difficulty: 'normal', skills: ['fitness', 'social'], minutes: 90 }),

  a('fitness', 'fit-trial', 'Probetraining', 'Nimm ein kostenloses Probetraining in einem Studio oder einer Halle mit.', { spot: 'gym', difficulty: 'normal', minutes: 90 }),
  a('fitness', 'fit-skate', 'Skatepark-Rookie', 'Board, Inliner oder Scooter – trau dich in den Skatepark.', { spot: 'sport', difficulty: 'hard', skills: ['fitness', 'exploration'] }),

  // ---- essen & trinken
  a('food', 'food-new-dish', 'Neues Rezept', 'Koch ein Gericht, das du noch nie gemacht hast – aus einer Küche, die du nicht kennst.', { method: 'photo', minutes: 75 }),
  a('food', 'food-restaurant', 'Unbekanntes Lokal', 'Iss in einem Restaurant, an dem du schon oft vorbeigelaufen bist.', { spot: 'food', difficulty: 'easy', skills: ['exploration'], minutes: 90 }),
  a('food', 'food-meal-prep', 'Meal-Prep-Sonntag', 'Koch Essen für drei Tage vor.', { difficulty: 'normal', skills: ['discipline'], objectives: ['Plan machen', 'Einkaufen', 'Kochen', 'Portionieren'] }),
  a('food', 'food-bread', 'Bäckermeister', 'Back ein Brot von Grund auf.', { difficulty: 'normal', method: 'photo', minutes: 180 }),
  a('food', 'food-veggie', 'Grüne Woche', 'Eine Woche lang vegetarisch essen.', { type: 'weekly', difficulty: 'hard', skills: ['discipline'], value: { target: 7, unit: 'Tage' } }),
  a('food', 'food-icecream', 'Eis-Ranking', 'Teste drei Eisdielen und kür einen Sieger.', { spot: 'food', difficulty: 'easy', skills: ['exploration'], objectives: ['Eisdiele 1', 'Eisdiele 2', 'Eisdiele 3', 'Sieger küren'] }),
  a('food', 'food-coffee', 'Barista-Level', 'Lerne Latte Art oder brüh Kaffee mal per Hand.', { difficulty: 'easy', skills: ['creativity', 'knowledge'], method: 'photo' }),
  a('food', 'food-dinner-party', 'Dinner-Gastgeber', 'Lade Leute zum selbstgekochten Abendessen ein.', { difficulty: 'hard', skills: ['social', 'creativity'], objectives: ['Gäste einladen', 'Menü planen', 'Kochen', 'Genießen'] }),
  a('food', 'food-no-sugar', 'Zuckerfrei', 'Drei Tage ohne zugesetzten Zucker.', { difficulty: 'normal', skills: ['discipline'], value: { target: 3, unit: 'Tage' } }),
  a('food', 'food-market-cook', 'Vom Markt auf den Teller', 'Kauf auf dem Markt ein und koch nur damit.', { spot: 'market', difficulty: 'normal', skills: ['creativity', 'exploration'] }),
  a('food', 'food-water', 'Hydration Hero', 'Trink heute zwei Liter Wasser.', { difficulty: 'mini', skills: ['discipline'], value: { target: 2, unit: 'Liter' } }),
  a('food', 'food-street-food', 'Streetfood-Tour', 'Probier dich über einen Streetfood-Markt.', { spot: 'market', difficulty: 'easy', minutes: 90 }),

  // ---- kreativ
  a('creative', 'cr-photo-day', 'Foto des Tages', 'Mach ein Foto, auf das du stolz bist. Licht, Winkel, Moment.', { difficulty: 'mini', method: 'photo' }),
  a('creative', 'cr-golden-hour', 'Golden Hour', 'Fotografiere eine Szene zur goldenen Stunde.', { spot: 'viewpoint', difficulty: 'easy', method: 'photo' }),
  a('creative', 'cr-sketch', 'Skizzenbuch', 'Zeichne einen Ort vor Ort – egal wie gut.', { spot: 'park', difficulty: 'easy', method: 'photo', minutes: 45 }),
  a('creative', 'cr-playlist', 'Soundtrack deines Monats', 'Stell eine Playlist mit 15 Songs zusammen, die diesen Monat beschreiben.', { difficulty: 'easy' }),
  a('creative', 'cr-poem', 'Zeilen schreiben', 'Schreib ein Gedicht, einen Rap oder eine Kurzgeschichte.', { difficulty: 'normal', skills: ['creativity', 'mental'] }),
  a('creative', 'cr-diy', 'DIY-Projekt', 'Bau, näh oder repariere etwas mit deinen Händen.', { difficulty: 'normal', method: 'photo', objectives: ['Idee', 'Material', 'Bauen', 'Foto vom Ergebnis'] }),
  a('creative', 'cr-film', 'Ein-Minuten-Film', 'Dreh einen Kurzfilm mit dem Handy – Story, Schnitt, Musik.', { difficulty: 'hard', method: 'photo', minutes: 180 }),
  a('creative', 'cr-gallery', 'Inspiration tanken', 'Geh in eine Galerie und nimm eine Idee mit nach Hause.', { spot: 'museum', difficulty: 'easy', skills: ['creativity', 'knowledge'] }),
  a('creative', 'cr-instrument', 'Erster Song', 'Lern die Akkorde eines Songs auf einem Instrument.', { difficulty: 'hard', skills: ['creativity', 'discipline'] }),
  a('creative', 'cr-plants', 'Grüner Daumen', 'Zieh eine Pflanze aus Samen oder Ableger.', { difficulty: 'normal', skills: ['creativity', 'discipline'], method: 'photo' }),
  a('creative', 'cr-letter-future', 'Brief an dein Zukunfts-Ich', 'Schreib dir einen Brief, den du in einem Jahr öffnest.', { difficulty: 'easy', skills: ['creativity', 'mental'] }),
  a('creative', 'cr-open-mic', 'Open Mic', 'Trau dich auf eine offene Bühne – oder schau dir eine an.', { spot: 'culture', difficulty: 'hard', skills: ['creativity', 'social'] }),

  a('creative', 'cr-cafe-write', 'Schreiben im Café', 'Setz dich mit Notizbuch in ein Café und schreib eine Stunde – Ideen, Pläne, Geschichten.', { spot: 'cafe', difficulty: 'easy', skills: ['creativity', 'mental'], minutes: 60 }),
  a('creative', 'cr-postcard', 'Postkartenmotiv', 'Fotografiere eine Sehenswürdigkeit so, wie sie noch niemand gezeigt hat.', { spot: 'sight', difficulty: 'easy', method: 'photo' }),

  // ---- kopf & balance
  a('mind', 'mind-digital-detox', 'Offline-Modus', 'Ein halber Tag komplett ohne Handy.', { difficulty: 'hard', skills: ['mental', 'discipline'], value: { target: 4, unit: 'Stunden' } }),
  a('mind', 'mind-meditate', 'Zehn Minuten Stille', 'Meditiere oder atme bewusst für 10 Minuten.', { difficulty: 'mini', minutes: 10 }),
  a('mind', 'mind-walk', 'Gedanken-Spaziergang', 'Ein Spaziergang allein ohne Kopfhörer.', { spot: 'park', difficulty: 'easy', minutes: 30 }),
  a('mind', 'mind-journal', 'Journal-Session', 'Schreib eine Seite über deinen Tag, deine Gedanken, deine Pläne.', { difficulty: 'mini', skills: ['mental', 'creativity'] }),
  a('mind', 'mind-gratitude', 'Drei gute Dinge', 'Notier drei Dinge, für die du heute dankbar bist.', { difficulty: 'mini' }),
  a('mind', 'mind-sleep', 'Schlaf-Reset', 'Eine Woche lang vor Mitternacht schlafen.', { type: 'weekly', difficulty: 'hard', skills: ['mental', 'discipline'], value: { target: 7, unit: 'Nächte' } }),
  a('mind', 'mind-bath', 'Spa-Tag', 'Sauna, Therme oder Badewanne – ein Abend nur für dich.', { spot: 'water', difficulty: 'easy', minutes: 120 }),
  a('mind', 'mind-nature', 'Waldbaden', 'Eine Stunde im Grünen, langsam und aufmerksam.', { spot: 'park', difficulty: 'easy', skills: ['mental', 'exploration'], minutes: 60 }),
  a('mind', 'mind-declutter-mind', 'Sorgen parken', 'Schreib alles auf, was dich gerade beschäftigt, und streich durch, was du nicht ändern kannst.', { difficulty: 'easy' }),
  a('mind', 'mind-no-social', 'Feed-Pause', 'Drei Tage keine sozialen Medien.', { difficulty: 'normal', skills: ['mental', 'discipline'], value: { target: 3, unit: 'Tage' } }),
  a('mind', 'mind-cold', 'Kalte Dusche', '30 Sekunden kalt zum Abschluss der Dusche.', { difficulty: 'mini', skills: ['mental', 'discipline'] }),

  a('mind', 'mind-cafe-slow', 'Slow Coffee', 'Ein Kaffee, ganz allein, ohne Handy, ohne Eile.', { spot: 'cafe', difficulty: 'mini', minutes: 30 }),

  // ---- neues lernen
  a('learn', 'learn-language', 'Erste Worte', 'Lern 30 Wörter einer neuen Sprache.', { difficulty: 'normal', value: { target: 30, unit: 'Wörter' } }),
  a('learn', 'learn-book', 'Buch durchziehen', 'Lies ein Buch von vorne bis hinten.', { difficulty: 'hard', skills: ['knowledge', 'discipline'], value: { target: 1, unit: 'Buch' } }),
  a('learn', 'learn-museum', 'Museumsrunde', 'Besuch ein Museum und lerne drei Fakten, die du weitererzählst.', { spot: 'museum', difficulty: 'easy', minutes: 90 }),
  a('learn', 'learn-library', 'Bibliotheksausweis', 'Hol dir einen Bibliotheksausweis und leih etwas aus.', { spot: 'library', difficulty: 'easy' }),
  a('learn', 'learn-course', 'Workshop-Abend', 'Mach einen Kurs vor Ort: Töpfern, Kochen, Fotografie …', { difficulty: 'normal', skills: ['knowledge', 'creativity'], minutes: 180 }),
  a('learn', 'learn-skill', 'Skill in 7 Tagen', 'Jeden Tag 20 Minuten an einem neuen Skill.', { type: 'weekly', difficulty: 'hard', skills: ['knowledge', 'discipline'], value: { target: 7, unit: 'Tage' } }),
  a('learn', 'learn-doc', 'Doku-Abend', 'Schau eine Doku über ein Thema, von dem du nichts weißt.', { difficulty: 'mini', minutes: 90 }),
  a('learn', 'learn-first-aid', 'Erste Hilfe auffrischen', 'Ein Erste-Hilfe-Kurs – vielleicht der wichtigste Skill überhaupt.', { difficulty: 'hard', skills: ['knowledge', 'social'], minutes: 480 }),
  a('learn', 'learn-history', 'Stadtgeschichte', 'Finde heraus, wie dein Viertel vor 100 Jahren aussah.', { spot: 'sight', difficulty: 'easy', skills: ['knowledge', 'exploration'] }),
  a('learn', 'learn-repair', 'Selbst reparieren', 'Repariere etwas Kaputtes mit einem Tutorial.', { difficulty: 'normal', skills: ['knowledge', 'discipline'], method: 'photo' }),
  a('learn', 'learn-podcast', 'Podcast-Deep-Dive', 'Hör drei Folgen eines Wissens-Podcasts.', { difficulty: 'easy', value: { target: 3, unit: 'Folgen' } }),
  a('learn', 'learn-chess', 'Schachzug', 'Lern die Grundlagen eines Strategiespiels und spiel eine Partie.', { difficulty: 'easy', skills: ['knowledge', 'mental'] }),

  a('learn', 'learn-deep-work', 'Deep-Work-Session', 'Zwei Stunden konzentriert an einem Ort, der dafür gemacht ist.', { spot: 'library', difficulty: 'normal', skills: ['knowledge', 'discipline'], minutes: 120 }),
  a('learn', 'learn-cafe-lang', 'Bestellen auf Fremdsprache', 'Bestell im Café in einer Sprache, die du gerade lernst.', { spot: 'cafe', difficulty: 'easy', skills: ['knowledge', 'social'] }),

  // ---- crew & social
  a('social', 'soc-call', 'Lange nicht gehört', 'Ruf jemanden an, mit dem du ewig nicht gesprochen hast.', { difficulty: 'easy', who: 'solo', type: 'personal' }),
  a('social', 'soc-game-night', 'Spieleabend', 'Organisier einen Abend mit Brett- oder Kartenspielen.', { difficulty: 'normal', objectives: ['Leute einladen', 'Spiele auswählen', 'Snacks', 'Spielen'] }),
  a('social', 'soc-volunteer', 'Ehrenamt-Schicht', 'Hilf einen Nachmittag bei einer Tafel, im Tierheim oder beim Aufräumen im Park.', { difficulty: 'hard', skills: ['social', 'discipline'], minutes: 240 }),
  a('social', 'soc-compliment', 'Komplimente-Run', 'Mach heute drei Menschen ein ehrliches Kompliment.', { difficulty: 'mini', value: { target: 3, unit: 'Komplimente' } }),
  a('social', 'soc-neighbors', 'Nachbarschaft', 'Lern einen Nachbarn mit Namen kennen.', { difficulty: 'easy', who: 'solo', type: 'personal' }),
  a('social', 'soc-quiz', 'Kneipenquiz', 'Stellt ein Team zusammen und tretet beim Pub-Quiz an.', { spot: 'bar', difficulty: 'normal', skills: ['social', 'knowledge'] }),
  a('social', 'soc-sport-team', 'Team-Spiel', 'Organisiert ein Spiel – Fußball, Volleyball, Boule.', { spot: 'sport', difficulty: 'normal', skills: ['social', 'fitness'] }),
  a('social', 'soc-cleanup', 'Clean-up-Crew', 'Sammelt eine Tüte Müll im Park oder am Ufer.', { spot: 'park', difficulty: 'easy', skills: ['social', 'discipline'], method: 'photo' }),
  a('social', 'soc-surprise', 'Überraschungspaket', 'Schick jemandem ein kleines Paket oder eine Postkarte.', { difficulty: 'easy', skills: ['social', 'creativity'] }),
  a('social', 'soc-host', 'Brunch-Gastgeber', 'Lade die Crew zum Brunch ein.', { difficulty: 'normal', skills: ['social', 'creativity'] }),
  a('social', 'soc-meetup', 'Neue Leute', 'Geh zu einem Treffen, Kurs oder Lauftreff, wo du niemanden kennst.', { difficulty: 'hard', skills: ['social', 'exploration'] }),
  a('social', 'soc-cinema', 'Crew-Kino', 'Gemeinsam ins Kino und danach Film-Debatte.', { spot: 'culture', difficulty: 'easy' }),

  a('social', 'soc-coffee-catchup', 'Auf einen Kaffee', 'Lad jemanden aus der Crew auf einen Kaffee ein – du zahlst.', { spot: 'cafe', difficulty: 'easy' }),
  a('social', 'soc-afterwork', 'Feierabend-Runde', 'Spontan nach der Arbeit auf ein Getränk – wer kommt, kommt.', { spot: 'bar', difficulty: 'easy' }),
  a('social', 'soc-sight-guide', 'Stadtführer', 'Zeig jemandem deinen Lieblingsort in der Stadt und erzähl seine Geschichte.', { spot: 'sight', difficulty: 'normal', skills: ['social', 'knowledge'] }),

  // ---- alltag
  a('home', 'home-declutter', 'Ausmisten', 'Sortier 20 Dinge aus, die du nicht mehr brauchst.', { difficulty: 'easy', value: { target: 20, unit: 'Dinge' } }),
  a('home', 'home-deep-clean', 'Deep Clean', 'Ein Raum, richtig sauber – inklusive der Ecken, die man nie macht.', { difficulty: 'normal', objectives: ['Aufräumen', 'Staub', 'Boden', 'Fenster'] }),
  a('home', 'home-inbox-zero', 'Inbox Zero', 'Arbeite dein Postfach bis auf null ab.', { difficulty: 'normal', skills: ['discipline', 'mental'] }),
  a('home', 'home-budget', 'Budget-Check', 'Geh deine Ausgaben des letzten Monats durch und setz dir ein Limit.', { difficulty: 'normal', skills: ['discipline', 'knowledge'] }),
  a('home', 'home-paperwork', 'Papierkram-Boss', 'Erledige die eine Sache, die du seit Wochen vor dir herschiebst.', { difficulty: 'hard' }),
  a('home', 'home-early', 'Frühaufsteher', 'Steh eine Stunde früher auf und nutz die Zeit für dich.', { difficulty: 'easy', skills: ['discipline', 'mental'] }),
  a('home', 'home-rearrange', 'Neues Level', 'Stell ein Zimmer um und gib ihm einen neuen Vibe.', { difficulty: 'normal', skills: ['creativity'], method: 'photo' }),
  a('home', 'home-sell', 'Flohmarkt-Hustle', 'Verkauf etwas, das du nicht mehr brauchst.', { spot: 'market', difficulty: 'normal', skills: ['discipline', 'social'] }),
  a('home', 'home-plan-week', 'Wochenplan', 'Plan deine Woche: Termine, Sport, Freizeit, Pausen.', { difficulty: 'mini', skills: ['discipline'] }),
  a('home', 'home-bed', 'Bett machen', 'Jeden Morgen, eine Woche lang.', { type: 'weekly', difficulty: 'easy', value: { target: 7, unit: 'Tage' } }),
  a('home', 'home-fix', 'Kleine Reparatur', 'Die wackelnde Schraube, das tropfende Ding – heute wird’s erledigt.', { difficulty: 'easy', method: 'photo' }),

  // ---- challenges
  a('challenge', 'ch-30-days', '30-Tage-Streak', 'Wähl eine Gewohnheit und zieh sie 30 Tage durch.', { type: 'story', difficulty: 'epic', value: { target: 30, unit: 'Tage' } }),
  a('challenge', 'ch-half-marathon', 'Halbmarathon', '21,1 Kilometer. Training inklusive.', { type: 'story', difficulty: 'legendary', skills: ['fitness', 'discipline'], value: { target: 21.1, unit: 'km' } }),
  a('challenge', 'ch-city-tour', 'Alle Wahrzeichen', 'Besuch an einem Tag fünf Sehenswürdigkeiten deiner Stadt.', { difficulty: 'hard', skills: ['exploration'], objectives: ['Wahrzeichen 1', 'Wahrzeichen 2', 'Wahrzeichen 3', 'Wahrzeichen 4', 'Wahrzeichen 5'] }),
  a('challenge', 'ch-no-spend', 'No-Spend-Week', 'Eine Woche nur Ausgaben für das Nötigste.', { difficulty: 'hard', value: { target: 7, unit: 'Tage' } }),
  a('challenge', 'ch-24h-offline', '24 Stunden offline', 'Ein ganzer Tag ohne Bildschirm.', { difficulty: 'epic', skills: ['mental', 'discipline'] }),
  a('challenge', 'ch-weekend-trip', 'Wochenend-Trip', 'Plane und mach einen Kurztrip – mit Übernachtung.', { type: 'story', difficulty: 'epic', skills: ['exploration', 'social'], objectives: ['Ziel wählen', 'Unterkunft buchen', 'Anreise', 'Highlight erleben', 'Zurückkommen'] }),
  a('challenge', 'ch-100-km', '100 km Rad', 'Fahr in einer Woche 100 Kilometer Rad.', { difficulty: 'epic', skills: ['fitness', 'exploration'], value: { target: 100, unit: 'km' } }),
  a('challenge', 'ch-all-museums', 'Kulturmarathon', 'Drei Museen an einem Wochenende.', { difficulty: 'hard', skills: ['knowledge', 'exploration'], objectives: ['Museum 1', 'Museum 2', 'Museum 3'] }),
  a('challenge', 'ch-learn-song', 'Bühnenreif', 'Lern ein Lied und spiel es jemandem vor.', { difficulty: 'epic', skills: ['creativity', 'social'], method: 'creator' }),
  a('challenge', 'ch-swim-lake', 'See-Durchquerung', 'Schwimm einmal quer über einen See (sicher, mit Begleitung).', { spot: 'water', difficulty: 'epic', skills: ['fitness', 'exploration'] }),
  a('challenge', 'ch-sunrise-week', 'Sieben Sonnenaufgänge', 'Sieh eine Woche lang jeden Sonnenaufgang.', { difficulty: 'epic', skills: ['discipline', 'mental'], value: { target: 7, unit: 'Sonnenaufgänge' } }),

  // ================================================================ more missions (board 2.0)
  // ---- zu zweit
  a('duo', 'duo-karaoke', 'Karaoke-Duett', 'Sucht euch einen Song, den ihr beide nicht könnt, und singt ihn trotzdem zusammen.', { spot: 'bar', difficulty: 'normal', minutes: 120 }),
  a('duo', 'duo-recreate', 'Erstes Date, Remastered', 'Spielt euer erstes Date nach – gleicher Ort, gleiche Bestellung, neue Erinnerungen.', { difficulty: 'normal', method: 'joint', minutes: 120 }),
  a('duo', 'duo-bucketlist', 'Gemeinsame Bucket List', 'Schreibt 20 Dinge auf, die ihr zusammen erleben wollt. Hakt das erste direkt ab.', { difficulty: 'easy', skills: ['social', 'creativity'], method: 'photo' }),
  a('duo', 'duo-lake-boat', 'Ruderboot-Mission', 'Leiht euch ein Ruder- oder Tretboot und erobert einen See.', { spot: 'water', difficulty: 'normal', skills: ['social', 'fitness'], minutes: 90 }),
  a('duo', 'duo-tasting', 'Blind Tasting', 'Fünf Sorten Schokolade, Käse oder Chips – mit verbundenen Augen raten.', { difficulty: 'easy', skills: ['social', 'creativity'], minutes: 45 }),
  a('duo', 'duo-swap', 'Hobby-Tausch', 'Jeder zeigt dem anderen eine Stunde lang sein Hobby. Danach wird getauscht.', { difficulty: 'normal', method: 'joint', minutes: 120 }),
  a('duo', 'duo-roadtrip', 'Spontaner Roadtrip', 'Ein Tag, ein Auto oder Zug, kein festes Ziel. Abwechselnd entscheidet jeder die nächste Richtung.', { difficulty: 'epic', skills: ['social', 'exploration'], objectives: ['Losfahren', 'Drei Stopps', 'Lokales Essen', 'Heimkommen'], minutes: 600 }),
  a('duo', 'duo-massage', 'Wellness-Abend daheim', 'Kerzen, Musik, Massage. Einer verwöhnt, dann wird gewechselt.', { difficulty: 'easy', skills: ['social', 'mental'], minutes: 60 }),
  a('duo', 'duo-teach', 'Lehrer für einen Abend', 'Bring der anderen Person etwas bei, das du gut kannst.', { difficulty: 'easy', skills: ['social', 'knowledge'], method: 'creator', minutes: 60 }),
  a('duo', 'duo-sunrise-coffee', 'Kaffee zum Sonnenaufgang', 'Thermoskanne einpacken und gemeinsam den Tag beginnen, bevor er beginnt.', { spot: 'viewpoint', difficulty: 'hard', skills: ['social', 'discipline'], minutes: 90 }),
  a('duo', 'duo-playlist', 'Unser Soundtrack', 'Baut eine Playlist mit Songs, die zu euren gemeinsamen Momenten gehören.', { difficulty: 'mini', skills: ['social', 'creativity'] }),
  a('duo', 'duo-market-date', 'Markt-Date', 'Jeder hat 10 Euro und kauft auf dem Markt eine Überraschung für den anderen.', { spot: 'market', difficulty: 'easy', minutes: 60 }),
  a('duo', 'duo-polaroid', 'Polaroid-Tag', 'Nur 10 Fotos für den ganzen Tag. Jedes muss sitzen.', { difficulty: 'normal', skills: ['social', 'creativity'], method: 'photo' }),
  a('duo', 'duo-gratitude', 'Danke sagen', 'Sagt euch gegenseitig fünf Dinge, die ihr am anderen schätzt. Laut.', { difficulty: 'mini', skills: ['social', 'mental'], method: 'joint' }),
  a('duo', 'duo-theatre', 'Kultur-Date', 'Theater, Konzert oder Lesung – etwas, das keiner von euch sonst wählen würde.', { spot: 'culture', difficulty: 'normal', skills: ['social', 'knowledge'], minutes: 180 }),

  // ---- entdecken
  a('explore', 'ex-random-bus', 'Zufallsbus', 'Steig in den nächsten Bus, fahr fünf Stationen und erkunde, wo du landest.', { difficulty: 'easy', minutes: 90 }),
  a('explore', 'ex-rooftop', 'Rooftop-Jäger', 'Finde eine Dachterrasse, ein Parkhausdach oder einen Turm mit Blick über die Stadt.', { spot: 'viewpoint', difficulty: 'normal', minutes: 60 }),
  a('explore', 'ex-backyard', 'Hinterhof-Entdecker', 'Finde drei Innenhöfe, Passagen oder versteckte Gassen in deinem Viertel.', { difficulty: 'easy', objectives: ['Ort 1', 'Ort 2', 'Ort 3'] }),
  a('explore', 'ex-bridge', 'Brückenläufer', 'Überquere an einem Tag so viele Brücken wie möglich.', { difficulty: 'normal', skills: ['exploration', 'fitness'], value: { target: 10, unit: 'Brücken' } }),
  a('explore', 'ex-church', 'Stille Orte', 'Besuch ein altes Bauwerk, eine Kirche oder ein Kloster und setz dich 10 Minuten hin.', { spot: 'sight', difficulty: 'mini', skills: ['exploration', 'mental'], minutes: 30 }),
  a('explore', 'ex-alphabet', 'Stadt-Alphabet', 'Fotografiere Buchstaben in der Stadt, bis dein Name komplett ist.', { difficulty: 'easy', skills: ['exploration', 'creativity'], method: 'photo', minutes: 60 }),
  a('explore', 'ex-oldest', 'Das älteste Haus', 'Finde das älteste Gebäude in deiner Umgebung und seine Geschichte.', { spot: 'sight', difficulty: 'normal', skills: ['exploration', 'knowledge'] }),
  a('explore', 'ex-night-walk', 'Nachtspaziergang', 'Lauf eine bekannte Strecke nach Einbruch der Dunkelheit – sie wird eine andere sein.', { difficulty: 'easy', minutes: 45 }),
  a('explore', 'ex-cemetery', 'Historischer Friedhof', 'Alte Friedhöfe sind oft die ruhigsten Parks einer Stadt. Respektvoll erkunden.', { spot: 'park', difficulty: 'easy', skills: ['exploration', 'mental'], minutes: 60 }),
  a('explore', 'ex-compass', 'Immer nach Norden', 'Geh 45 Minuten immer Richtung Norden – Abweichungen nur, wenn es nicht anders geht.', { difficulty: 'normal', skills: ['exploration', 'fitness'], minutes: 60 }),
  a('explore', 'ex-island', 'Inselhüpfer', 'Erreiche eine Insel, Halbinsel oder Landzunge in deiner Region.', { spot: 'water', difficulty: 'hard', minutes: 240 }),
  a('explore', 'ex-flea', 'Flohmarkt-Fund', 'Geh über einen Flohmarkt und finde das seltsamste Ding für unter 5 Euro.', { spot: 'market', difficulty: 'easy', skills: ['exploration', 'creativity'], minutes: 90 }),
  a('explore', 'ex-sightseeing-bike', 'Sightseeing auf Rädern', 'Fahr mit dem Rad zu drei Sehenswürdigkeiten deiner Stadt.', { difficulty: 'normal', skills: ['exploration', 'fitness'], objectives: ['Sehenswürdigkeit 1', 'Sehenswürdigkeit 2', 'Sehenswürdigkeit 3'] }),
  a('explore', 'ex-local-tip', 'Frag die Locals', 'Frag drei Fremde nach ihrem Lieblingsort in der Nähe – und geh zu einem davon.', { difficulty: 'normal', skills: ['exploration', 'social'] }),
  a('explore', 'ex-gallery-hop', 'Galerie-Hopping', 'Drei Galerien an einem Nachmittag.', { spot: 'museum', difficulty: 'normal', skills: ['exploration', 'knowledge'], minutes: 180 }),

  // ---- fitness
  a('fitness', 'fit-hiit', '20-Minuten-HIIT', 'Zwanzig Minuten, keine Ausreden, kein Equipment.', { difficulty: 'easy', minutes: 20 }),
  a('fitness', 'fit-squats', 'Squat-Challenge', 'Mach im Laufe des Tages 100 Kniebeugen.', { difficulty: 'easy', skills: ['fitness', 'discipline'], value: { target: 100, unit: 'Kniebeugen' } }),
  a('fitness', 'fit-run-10k', 'Die 10-km-Marke', 'Lauf zehn Kilometer am Stück. Tempo egal.', { difficulty: 'hard', skills: ['fitness', 'discipline'], value: { target: 10, unit: 'km' } }),
  a('fitness', 'fit-track', 'Bahnrunden', 'Ab auf die Laufbahn: 8 Runden, die letzte im Sprint.', { spot: 'sport', difficulty: 'normal', minutes: 40 }),
  a('fitness', 'fit-pullup', 'Erster Klimmzug', 'Trainiere, bis du einen sauberen Klimmzug schaffst.', { spot: 'gym', difficulty: 'hard', skills: ['fitness', 'discipline'] }),
  a('fitness', 'fit-walk-meeting', 'Walk & Talk', 'Mach dein nächstes Telefonat im Gehen.', { difficulty: 'mini', skills: ['fitness', 'social'], minutes: 30 }),
  a('fitness', 'fit-jump', 'Seilspringen', 'Fünf Minuten Seilspringen ohne Pause.', { difficulty: 'easy', value: { target: 5, unit: 'Minuten' } }),
  a('fitness', 'fit-mobility', 'Mobility-Morgen', 'Zehn Minuten Mobilisation direkt nach dem Aufstehen – eine Woche lang.', { type: 'weekly', difficulty: 'normal', skills: ['fitness', 'discipline'], value: { target: 7, unit: 'Tage' } }),
  a('fitness', 'fit-sup', 'Stand-up-Paddling', 'Leih dir ein Board und bleib wenigstens kurz trocken.', { spot: 'water', difficulty: 'normal', skills: ['fitness', 'exploration'], minutes: 90 }),
  a('fitness', 'fit-tabletennis', 'Tischtennis-Turnier', 'Fordere drei Leute an der Platte heraus.', { spot: 'sport', difficulty: 'easy', skills: ['fitness', 'social'], value: { target: 3, unit: 'Spiele' } }),
  a('fitness', 'fit-cycle-hills', 'Bergwertung', 'Fahr mit dem Rad den steilsten Hügel deiner Gegend hoch.', { difficulty: 'hard', skills: ['fitness', 'exploration'] }),
  a('fitness', 'fit-active-week', 'Aktive Woche', 'Jeden Tag mindestens 30 Minuten Bewegung.', { type: 'weekly', difficulty: 'hard', skills: ['fitness', 'discipline'], value: { target: 7, unit: 'Tage' } }),
  a('fitness', 'fit-boxing', 'Boxtraining', 'Ein Probetraining im Box- oder Kampfsportgym.', { spot: 'gym', difficulty: 'hard', skills: ['fitness', 'mental'], minutes: 90 }),
  a('fitness', 'fit-park-run', 'Parklauf', 'Dreh drei Runden durch deinen Lieblingspark.', { spot: 'park', difficulty: 'normal', minutes: 45 }),

  // ---- essen & trinken
  a('food', 'food-pasta', 'Pasta von Hand', 'Mach Nudelteig selbst – Mehl, Eier, Geduld.', { difficulty: 'normal', method: 'photo', minutes: 90 }),
  a('food', 'food-sushi', 'Sushi-Meister', 'Roll dein eigenes Sushi.', { difficulty: 'normal', skills: ['creativity', 'knowledge'], method: 'photo', minutes: 90 }),
  a('food', 'food-world-kitchen', 'Weltküche', 'Koch ein Gericht aus einem Land, aus dem du noch nie etwas gegessen hast.', { difficulty: 'normal', skills: ['creativity', 'exploration'], method: 'photo' }),
  a('food', 'food-fridge', 'Kühlschrank-Challenge', 'Koch etwas nur aus dem, was gerade da ist. Kein Einkauf.', { difficulty: 'easy', skills: ['creativity', 'discipline'], method: 'photo' }),
  a('food', 'food-brunch', 'Brunch-Spot', 'Teste einen neuen Brunch-Spot und bewerte ihn ehrlich.', { spot: 'cafe', difficulty: 'easy', skills: ['exploration'], minutes: 90 }),
  a('food', 'food-spice', 'Schärfe-Level', 'Probier etwas richtig Scharfes – auf eigenes Risiko.', { spot: 'food', difficulty: 'normal', skills: ['exploration', 'mental'] }),
  a('food', 'food-ferment', 'Fermentier-Labor', 'Setz Kimchi, Sauerkraut oder Kombucha an.', { difficulty: 'normal', skills: ['creativity', 'knowledge'], method: 'photo' }),
  a('food', 'food-cake', 'Tortenkunst', 'Back einen Kuchen oder eine Torte für jemand anderen.', { difficulty: 'normal', skills: ['creativity', 'social'], method: 'photo' }),
  a('food', 'food-picnic-solo', 'Solo-Picknick', 'Pack dir dein Lieblingsessen ein und iss draußen.', { spot: 'park', difficulty: 'easy', skills: ['mental', 'exploration'], minutes: 60 }),
  a('food', 'food-cocktail', 'Mixologe', 'Mix einen Cocktail oder Mocktail nach Rezept – sauber dekoriert.', { difficulty: 'easy', skills: ['creativity'], method: 'photo' }),
  a('food', 'food-no-delivery', 'Liefer-Pause', 'Eine Woche nichts bestellen – alles selbst gemacht.', { type: 'weekly', difficulty: 'hard', skills: ['discipline'], value: { target: 7, unit: 'Tage' } }),
  a('food', 'food-grandma', 'Omas Rezept', 'Lass dir ein Familienrezept geben und koch es nach.', { difficulty: 'normal', skills: ['creativity', 'social'], method: 'photo' }),
  a('food', 'food-bbq', 'Grillmeister', 'Organisier eine Grill-Session – gerne auch vegetarisch.', { spot: 'park', difficulty: 'normal', skills: ['social', 'creativity'], minutes: 180 }),
  a('food', 'food-breakfast-club', 'Frühstücksclub', 'Ein richtiges Frühstück, eine Woche lang – kein Kaffee-to-go als Mahlzeit.', { type: 'weekly', difficulty: 'normal', skills: ['discipline'], value: { target: 7, unit: 'Tage' } }),
  a('food', 'food-coffee-tour', 'Kaffee-Tour', 'Drei Cafés, drei Espressi, ein Sieger.', { spot: 'cafe', difficulty: 'easy', skills: ['exploration'], objectives: ['Café 1', 'Café 2', 'Café 3', 'Sieger küren'] }),

  // ---- kreativ
  a('creative', 'cr-collage', 'Collage', 'Mach eine Collage aus alten Magazinen, Fotos oder Tickets.', { difficulty: 'easy', method: 'photo', minutes: 60 }),
  a('creative', 'cr-portrait', 'Porträt-Session', 'Fotografiere eine Person so, dass sie das Bild selbst lieben wird.', { difficulty: 'normal', skills: ['creativity', 'social'], method: 'photo' }),
  a('creative', 'cr-beat', 'Ersten Beat bauen', 'Bau mit einer kostenlosen App einen Beat von 30 Sekunden.', { difficulty: 'normal', skills: ['creativity', 'knowledge'] }),
  a('creative', 'cr-graffiti-sketch', 'Tag entwerfen', 'Entwirf deinen eigenen Schriftzug – auf Papier.', { difficulty: 'easy', method: 'photo' }),
  a('creative', 'cr-upcycle', 'Upcycling', 'Mach aus etwas Altem etwas Neues und Nützliches.', { difficulty: 'normal', skills: ['creativity', 'discipline'], method: 'photo' }),
  a('creative', 'cr-night-photo', 'Neon-Nacht', 'Fotografiere Neonlichter, Spiegelungen und Lichter der Stadt.', { difficulty: 'easy', skills: ['creativity', 'exploration'], method: 'photo', minutes: 60 }),
  a('creative', 'cr-short-story', 'Sechs Wörter', 'Schreib eine ganze Geschichte in genau sechs Wörtern. Dann zehn davon.', { difficulty: 'mini', skills: ['creativity', 'mental'] }),
  a('creative', 'cr-paint', 'Leinwand', 'Mal ein Bild auf Leinwand. Abstrakt zählt.', { difficulty: 'normal', method: 'photo', minutes: 120 }),
  a('creative', 'cr-vlog', 'Ein Tag im Leben', 'Dreh einen 60-Sekunden-Clip über deinen Tag.', { difficulty: 'normal', skills: ['creativity', 'social'], method: 'photo' }),
  a('creative', 'cr-crochet', 'Masche für Masche', 'Lern Häkeln oder Stricken und mach ein kleines Teil.', { difficulty: 'hard', skills: ['creativity', 'discipline'], method: 'photo' }),
  a('creative', 'cr-moodboard', 'Moodboard', 'Sammle 20 Bilder für ein Ziel, eine Reise oder deinen Style.', { difficulty: 'easy', skills: ['creativity', 'mental'] }),
  a('creative', 'cr-museum-sketch', 'Zeichnen im Museum', 'Such dir ein Werk aus und zeichne es ab.', { spot: 'museum', difficulty: 'easy', method: 'photo', minutes: 60 }),
  a('creative', 'cr-pottery', 'Töpferscheibe', 'Ein Töpferkurs – und eine Schale, die vielleicht hält.', { difficulty: 'normal', skills: ['creativity', 'knowledge'], method: 'photo', minutes: 180 }),
  a('creative', 'cr-lyrics', 'Songtext', 'Schreib einen Songtext mit Refrain über deine Stadt.', { difficulty: 'normal', skills: ['creativity'] }),

  // ---- kopf & balance
  a('mind', 'mind-breath', 'Box Breathing', 'Vier Runden: 4 Sekunden ein, 4 halten, 4 aus, 4 halten.', { difficulty: 'mini', minutes: 5 }),
  a('mind', 'mind-sunset-solo', 'Sonnenuntergang allein', 'Schau dir allein einen Sonnenuntergang an. Nur du und der Himmel.', { spot: 'viewpoint', difficulty: 'easy', skills: ['mental', 'exploration'], minutes: 45 }),
  a('mind', 'mind-screen-time', 'Bildschirmzeit halbieren', 'Halbiere deine Bildschirmzeit gegenüber gestern.', { difficulty: 'normal', skills: ['mental', 'discipline'] }),
  a('mind', 'mind-no-phone-bed', 'Handy raus aus dem Schlafzimmer', 'Eine Woche lang schläft das Handy woanders.', { type: 'weekly', difficulty: 'normal', skills: ['mental', 'discipline'], value: { target: 7, unit: 'Nächte' } }),
  a('mind', 'mind-say-no', 'Nein sagen', 'Sag heute einmal bewusst Nein zu etwas, das du nicht willst.', { difficulty: 'easy', skills: ['mental', 'social'] }),
  a('mind', 'mind-reflection', 'Monatsrückblick', 'Was lief gut, was nicht, was nimmst du mit? Schreib es auf.', { difficulty: 'easy', skills: ['mental', 'creativity'] }),
  a('mind', 'mind-library-calm', 'Leise Stunde', 'Eine Stunde in der Bibliothek – lesen, denken, nichts tun.', { spot: 'library', difficulty: 'easy', minutes: 60 }),
  a('mind', 'mind-sauna', 'Sauna-Runde', 'Drei Saunagänge, dazwischen kalt.', { spot: 'water', difficulty: 'normal', skills: ['mental', 'fitness'], minutes: 150 }),
  a('mind', 'mind-boredom', 'Langeweile aushalten', 'Zwanzig Minuten nichts tun. Kein Handy, keine Musik, kein Buch.', { difficulty: 'easy', minutes: 20 }),
  a('mind', 'mind-values', 'Deine fünf Werte', 'Schreib die fünf Werte auf, nach denen du leben willst.', { difficulty: 'easy', skills: ['mental', 'knowledge'] }),
  a('mind', 'mind-forgive', 'Loslassen', 'Schreib einen Brief an jemanden, dem du etwas verzeihst. Abschicken optional.', { difficulty: 'normal', skills: ['mental', 'creativity'] }),
  a('mind', 'mind-tea', 'Tee-Zeremonie', 'Bereite Tee in Ruhe zu und trink ihn ohne Ablenkung.', { difficulty: 'mini', minutes: 20 }),
  a('mind', 'mind-morning-routine', 'Morgenroutine bauen', 'Finde drei Dinge für deinen Morgen und zieh sie fünf Tage durch.', { type: 'weekly', difficulty: 'normal', skills: ['mental', 'discipline'], value: { target: 5, unit: 'Tage' } }),
  a('mind', 'mind-park-bench', 'Parkbank-Beobachter', 'Setz dich auf eine Bank und beobachte 15 Minuten nur, was passiert.', { spot: 'park', difficulty: 'mini', minutes: 20 }),

  // ---- neues lernen
  a('learn', 'learn-cook-knife', 'Messertechnik', 'Lern, eine Zwiebel wie ein Profi zu schneiden.', { difficulty: 'easy', skills: ['knowledge', 'creativity'] }),
  a('learn', 'learn-typing', 'Zehn-Finger', 'Übe eine Woche lang täglich Zehn-Finger-Schreiben.', { type: 'weekly', difficulty: 'normal', skills: ['knowledge', 'discipline'], value: { target: 7, unit: 'Tage' } }),
  a('learn', 'learn-stars', 'Sternbilder', 'Lern drei Sternbilder und finde sie nachts am Himmel.', { difficulty: 'easy', skills: ['knowledge', 'exploration'], objectives: ['Sternbild 1', 'Sternbild 2', 'Sternbild 3'] }),
  a('learn', 'learn-plants', 'Pflanzenkenner', 'Bestimme zehn Pflanzen oder Bäume auf einem Spaziergang.', { spot: 'park', difficulty: 'easy', skills: ['knowledge', 'exploration'] }),
  a('learn', 'learn-code', 'Hallo Welt', 'Schreib dein erstes kleines Programm.', { difficulty: 'normal', skills: ['knowledge', 'creativity'] }),
  a('learn', 'learn-sign', 'Gebärdensprache', 'Lern das Alphabet in Gebärdensprache.', { difficulty: 'normal', skills: ['knowledge', 'social'] }),
  a('learn', 'learn-knots', 'Knotenkunde', 'Lern fünf Knoten, die man wirklich braucht.', { difficulty: 'easy', value: { target: 5, unit: 'Knoten' } }),
  a('learn', 'learn-ted', 'Vortrags-Abend', 'Schau drei Vorträge zu Themen, die du nicht kennst, und erzähl jemandem davon.', { difficulty: 'easy', skills: ['knowledge', 'social'], value: { target: 3, unit: 'Vorträge' } }),
  a('learn', 'learn-tour', 'Stadtführung', 'Mach eine Stadtführung mit – auch als Einheimischer.', { spot: 'sight', difficulty: 'easy', skills: ['knowledge', 'exploration'], minutes: 120 }),
  a('learn', 'learn-wiki', 'Zufallsartikel', 'Lies fünf zufällige Lexikon-Artikel und merk dir je einen Fakt.', { difficulty: 'mini', value: { target: 5, unit: 'Artikel' } }),
  a('learn', 'learn-finance', 'Finanz-Basics', 'Versteh, wie Zinseszins, ETF und Inflation funktionieren.', { difficulty: 'normal', skills: ['knowledge', 'discipline'] }),
  a('learn', 'learn-bike-repair', 'Platten flicken', 'Flick einen Fahrradschlauch selbst.', { difficulty: 'normal', skills: ['knowledge', 'discipline'], method: 'photo' }),
  a('learn', 'learn-juggle', 'Jonglieren', 'Lern, mit drei Bällen zu jonglieren.', { difficulty: 'hard', skills: ['knowledge', 'fitness'] }),
  a('learn', 'learn-book-club', 'Lesekreis', 'Lest dasselbe Buch und trefft euch zum Austausch.', { difficulty: 'hard', skills: ['knowledge', 'social'], method: 'joint' }),

  // ---- crew & social
  a('social', 'soc-bowling', 'Bowling-Abend', 'Ab auf die Bahn. Verlierer zahlt die Pommes.', { difficulty: 'easy', skills: ['social', 'fitness'], minutes: 120 }),
  a('social', 'soc-escape', 'Escape Room', 'Sperrt euch ein und kommt gemeinsam wieder raus.', { difficulty: 'hard', skills: ['social', 'knowledge'], minutes: 90 }),
  a('social', 'soc-potluck', 'Potluck', 'Jeder bringt ein Gericht mit, keiner kocht alles.', { difficulty: 'normal', skills: ['social', 'creativity'], objectives: ['Termin finden', 'Gerichte verteilen', 'Treffen'] }),
  a('social', 'soc-movie-marathon', 'Film-Marathon', 'Eine ganze Trilogie an einem Abend.', { difficulty: 'normal', minutes: 480 }),
  a('social', 'soc-sports-watch', 'Public Viewing', 'Schaut ein Spiel zusammen – in einer Bar oder draußen.', { spot: 'bar', difficulty: 'easy', minutes: 150 }),
  a('social', 'soc-workout-buddy', 'Trainingspartner', 'Trainiert eine Woche lang zweimal zusammen.', { type: 'weekly', difficulty: 'normal', skills: ['social', 'fitness'], value: { target: 2, unit: 'Trainings' } }),
  a('social', 'soc-memories', 'Fotobuch', 'Macht ein Fotobuch eurer Crew-Abenteuer.', { difficulty: 'hard', skills: ['social', 'creativity'], method: 'photo' }),
  a('social', 'soc-intro', 'Verkuppeln', 'Stell zwei Leute einander vor, die sich mögen könnten.', { difficulty: 'easy', who: 'solo', type: 'personal' }),
  a('social', 'soc-park-games', 'Parkspiele', 'Frisbee, Wikingerschach oder Boule im Park.', { spot: 'park', difficulty: 'easy', skills: ['social', 'fitness'], minutes: 90 }),
  a('social', 'soc-birthday', 'Geburtstagsüberraschung', 'Plant eine Überraschung für jemanden aus der Crew.', { difficulty: 'hard', skills: ['social', 'creativity'], objectives: ['Idee', 'Crew einweihen', 'Vorbereiten', 'Überraschen'] }),
  a('social', 'soc-voice-note', 'Sprachnachricht statt Text', 'Schick drei Leuten heute eine Sprachnachricht statt zu tippen.', { difficulty: 'mini', who: 'solo', type: 'personal', value: { target: 3, unit: 'Nachrichten' } }),
  a('social', 'soc-reunion', 'Klassentreffen light', 'Trefft euch mit jemandem aus Schulzeiten.', { difficulty: 'normal', skills: ['social', 'mental'] }),
  a('social', 'soc-library-games', 'Spieleabend in der Bibliothek', 'Viele Bibliotheken verleihen Brettspiele. Holt euch eins und spielt.', { spot: 'library', difficulty: 'easy', skills: ['social', 'knowledge'] }),
  a('social', 'soc-concert', 'Live-Musik', 'Eine Band, die keiner von euch kennt. Hingehen und tanzen.', { spot: 'culture', difficulty: 'normal', skills: ['social', 'exploration'], minutes: 180 }),

  // ---- alltag
  a('home', 'home-wardrobe', 'Kleiderschrank-Reset', 'Alles raus, nur was du liebst, kommt zurück.', { difficulty: 'normal', skills: ['discipline', 'creativity'], objectives: ['Ausräumen', 'Sortieren', 'Spenden-Tüte', 'Einräumen'] }),
  a('home', 'home-digital', 'Digitaler Frühjahrsputz', 'Lösch 200 Fotos, Apps oder Dateien, die du nicht brauchst.', { difficulty: 'easy', skills: ['discipline', 'mental'], value: { target: 200, unit: 'Dateien' } }),
  a('home', 'home-subscriptions', 'Abo-Killer', 'Prüf alle Abos und kündige eins, das du nicht nutzt.', { difficulty: 'easy', skills: ['discipline', 'knowledge'] }),
  a('home', 'home-fridge-clean', 'Kühlschrank-Reset', 'Kühlschrank leeren, putzen, neu sortieren.', { difficulty: 'easy', method: 'photo' }),
  a('home', 'home-passwords', 'Passwort-Upgrade', 'Richte einen Passwortmanager ein und ändere drei schwache Passwörter.', { difficulty: 'normal', skills: ['discipline', 'knowledge'] }),
  a('home', 'home-backup', 'Backup-Held', 'Sichere deine wichtigsten Fotos und Dokumente doppelt.', { difficulty: 'easy', skills: ['discipline', 'knowledge'] }),
  a('home', 'home-laundry', 'Wäsche-Combo', 'Waschen, trocknen, falten, wegräumen – alles am selben Tag.', { difficulty: 'easy', objectives: ['Waschen', 'Trocknen', 'Falten', 'Wegräumen'] }),
  a('home', 'home-plants', 'Pflanzen-Pflege', 'Topf eine Pflanze um, die es dringend braucht.', { difficulty: 'easy', skills: ['discipline', 'creativity'], method: 'photo' }),
  a('home', 'home-desk', 'Schreibtisch-Setup', 'Mach deinen Arbeitsplatz aufgeräumt und ergonomisch.', { difficulty: 'easy', skills: ['discipline', 'creativity'], method: 'photo' }),
  a('home', 'home-documents', 'Ordner-Ordnung', 'Sortier deine Dokumente in ein System, das du wiederfindest.', { difficulty: 'normal', skills: ['discipline'] }),
  a('home', 'home-meal-plan', 'Essensplan', 'Plan die Mahlzeiten der Woche und schreib eine Einkaufsliste.', { difficulty: 'mini', skills: ['discipline', 'creativity'] }),
  a('home', 'home-energy', 'Energiespar-Check', 'Finde drei Stromfresser in deiner Wohnung und schalte sie ab.', { difficulty: 'easy', skills: ['discipline', 'knowledge'], value: { target: 3, unit: 'Geräte' } }),
  a('home', 'home-tidy-week', '15-Minuten-Ordnung', 'Jeden Abend 15 Minuten aufräumen – eine Woche lang.', { type: 'weekly', difficulty: 'normal', value: { target: 7, unit: 'Tage' } }),
  a('home', 'home-second-hand', 'Verschenken', 'Stell drei Dinge zum Verschenken raus oder online.', { spot: 'market', difficulty: 'easy', skills: ['discipline', 'social'] }),

  // ---- challenges
  a('challenge', 'ch-marathon', 'Marathon', '42,195 Kilometer. Die Legende unter den Missionen.', { type: 'story', difficulty: 'legendary', skills: ['fitness', 'discipline'], value: { target: 42.195, unit: 'km' } }),
  a('challenge', 'ch-book-month', 'Vier Bücher, ein Monat', 'Ein Buch pro Woche, einen Monat lang.', { type: 'story', difficulty: 'epic', skills: ['knowledge', 'discipline'], value: { target: 4, unit: 'Bücher' } }),
  a('challenge', 'ch-language-month', 'Sprach-Sprint', '30 Tage lang täglich 15 Minuten eine neue Sprache.', { type: 'story', difficulty: 'epic', skills: ['knowledge', 'discipline'], value: { target: 30, unit: 'Tage' } }),
  a('challenge', 'ch-alcohol-free', 'Trockener Monat', 'Einen Monat ohne Alkohol.', { type: 'story', difficulty: 'epic', skills: ['discipline', 'mental'], value: { target: 30, unit: 'Tage' } }),
  a('challenge', 'ch-cook-week', 'Jeden Tag selbst gekocht', 'Sieben Tage, jede Hauptmahlzeit selbst gemacht.', { difficulty: 'hard', skills: ['creativity', 'discipline'], value: { target: 7, unit: 'Tage' } }),
  a('challenge', 'ch-early-month', '5-Uhr-Club', 'Zwei Wochen lang um 5 Uhr aufstehen.', { type: 'story', difficulty: 'epic', skills: ['discipline', 'mental'], value: { target: 14, unit: 'Tage' } }),
  a('challenge', 'ch-pushups-1000', '1000 Liegestütze', 'Sammle in einer Woche tausend Liegestütze.', { difficulty: 'epic', skills: ['fitness', 'discipline'], value: { target: 1000, unit: 'Liegestütze' } }),
  a('challenge', 'ch-peak', 'Echter Gipfel', 'Besteig einen Berg mit über 1000 Metern Höhe.', { type: 'story', difficulty: 'epic', skills: ['fitness', 'exploration'], objectives: ['Route planen', 'Aufstieg', 'Gipfelfoto', 'Sicher zurück'] }),
  a('challenge', 'ch-steps-week', '100.000 Schritte', 'Hunderttausend Schritte in sieben Tagen.', { difficulty: 'hard', skills: ['fitness', 'discipline'], value: { target: 100000, unit: 'Schritte' } }),
  a('challenge', 'ch-public-speak', 'Rede halten', 'Halte eine kurze Rede vor Publikum – Hochzeit, Meetup, Geburtstag.', { difficulty: 'epic', skills: ['social', 'mental'], method: 'creator' }),
  a('challenge', 'ch-triathlon', 'Mini-Triathlon', 'Schwimmen, Rad, Laufen – an einem Tag, in deinem Tempo.', { type: 'story', difficulty: 'legendary', skills: ['fitness', 'discipline'], objectives: ['500 m Schwimmen', '20 km Rad', '5 km Laufen'] }),
  a('challenge', 'ch-city-all', 'Alle Bezirke', 'Besuch jeden Stadtteil deiner Stadt mindestens einmal.', { type: 'story', difficulty: 'legendary', skills: ['exploration'], value: { target: 12, unit: 'Stadtteile' } }),
  a('challenge', 'ch-no-sugar-month', 'Zuckerfreier Monat', 'Dreißig Tage ohne zugesetzten Zucker.', { type: 'story', difficulty: 'legendary', skills: ['discipline'], value: { target: 30, unit: 'Tage' } }),

  // ---- mutproben & abenteuer
  a('adventure', 'adv-solo-dinner', 'Allein essen gehen', 'Setz dich allein in ein Restaurant – ohne Handy als Schutzschild.', { spot: 'food', difficulty: 'normal', minutes: 75 }),
  a('adventure', 'adv-solo-cinema', 'Allein ins Kino', 'Ein Film, ein Ticket, nur du.', { spot: 'culture', difficulty: 'easy', minutes: 150 }),
  a('adventure', 'adv-stranger-talk', 'Fremde ansprechen', 'Beginne heute drei Gespräche mit Fremden.', { difficulty: 'normal', skills: ['social', 'mental'], value: { target: 3, unit: 'Gespräche' } }),
  a('adventure', 'adv-climb-tower', 'Höhenangst-Boss', 'Steig auf einen Turm, auch wenn die Knie zittern.', { spot: 'viewpoint', difficulty: 'hard', skills: ['mental', 'fitness'] }),
  a('adventure', 'adv-cold-water', 'Eisbaden', 'Ab ins kalte Wasser – mit Begleitung, kurz und sicher.', { spot: 'water', difficulty: 'hard', skills: ['mental', 'fitness'] }),
  a('adventure', 'adv-new-hair', 'Neuer Look', 'Lass dir eine Frisur schneiden, die du dich nie getraut hast.', { difficulty: 'hard', skills: ['mental', 'creativity'], method: 'photo' }),
  a('adventure', 'adv-yes-day', 'Yes Day', 'Sag einen Tag lang Ja zu jeder (vernünftigen) Einladung und Idee.', { difficulty: 'hard', skills: ['social', 'exploration'] }),
  a('adventure', 'adv-tent', 'Zeltnacht', 'Eine Nacht im Zelt – Campingplatz, Garten, Wildnis mit Erlaubnis.', { difficulty: 'epic', skills: ['exploration', 'fitness'], objectives: ['Ausrüstung', 'Zelt aufbauen', 'Nacht durchziehen', 'Sonnenaufgang'] }),
  a('adventure', 'adv-improv', 'Impro-Theater', 'Eine Schnupperstunde Improtheater.', { spot: 'culture', difficulty: 'hard', skills: ['social', 'creativity'] }),
  a('adventure', 'adv-ask-discount', 'Einfach fragen', 'Frag heute einmal nach etwas, das dir peinlich ist – Rabatt, Hilfe, Upgrade.', { difficulty: 'easy', skills: ['social', 'mental'] }),
  a('adventure', 'adv-zipline', 'Hochseilgarten', 'Kletterwald oder Hochseilgarten – mit Gurt und Adrenalin.', { difficulty: 'hard', skills: ['fitness', 'mental'], minutes: 180 }),
  a('adventure', 'adv-dance-public', 'Tanz im Park', 'Tanz zu einem Song mitten im Park. Leute gucken – egal.', { spot: 'park', difficulty: 'normal', skills: ['mental', 'fitness'] }),
  a('adventure', 'adv-solo-trip', 'Solo-Ausflug', 'Fahr allein in eine Stadt, in der du niemanden kennst.', { difficulty: 'epic', skills: ['exploration', 'mental'], minutes: 600 }),
  a('adventure', 'adv-cold-call', 'Den Anruf machen', 'Ruf bei der Stelle, dem Verein oder der Person an, vor der du dich drückst.', { difficulty: 'normal', skills: ['mental', 'discipline'] }),
  a('adventure', 'adv-karaoke-solo', 'Solo auf der Bühne', 'Sing einen Song allein beim Karaoke.', { spot: 'bar', difficulty: 'hard', skills: ['social', 'mental'] }),
  a('adventure', 'adv-food-courage', 'Mutiges Essen', 'Probier etwas, wovor du dich bisher geekelt hast.', { spot: 'food', difficulty: 'normal', skills: ['exploration', 'mental'] }),
  a('adventure', 'adv-wild-swim', 'Mitternachtsschwimmen', 'Ein kurzer Sprung ins Wasser bei Nacht – nur mit Begleitung und an sicheren Orten.', { spot: 'water', difficulty: 'hard', skills: ['exploration', 'mental'], who: 'duo' }),
  a('adventure', 'adv-busk', 'Straßenmusik', 'Spiel oder sing zehn Minuten auf der Straße.', { difficulty: 'epic', skills: ['creativity', 'mental'] }),
  a('adventure', 'adv-blind-pick', 'Blinde Wahl', 'Lass jemand anderen dein Mittagessen bestellen.', { spot: 'food', difficulty: 'easy', skills: ['exploration', 'social'], who: 'duo' }),

  // ---- natur & outdoor
  a('nature', 'nat-forest', 'Waldlauf', 'Lauf oder geh eine Runde nur auf Waldwegen.', { difficulty: 'normal', value: { target: 5, unit: 'km' } }),
  a('nature', 'nat-birds', 'Vogelbeobachtung', 'Erkenne fünf verschiedene Vogelarten.', { spot: 'park', difficulty: 'easy', skills: ['exploration', 'knowledge'] }),
  a('nature', 'nat-sunrise-lake', 'Nebel am See', 'Sei bei Sonnenaufgang an einem See.', { spot: 'water', difficulty: 'hard', skills: ['exploration', 'discipline'], minutes: 90 }),
  a('nature', 'nat-barefoot', 'Barfußpfad', 'Lauf 20 Minuten barfuß über Wiese, Sand oder Moos.', { spot: 'park', difficulty: 'easy', skills: ['fitness', 'mental'], minutes: 20 }),
  a('nature', 'nat-herbs', 'Kräuter sammeln', 'Finde und bestimme drei essbare Wildkräuter – nur sammeln, was du sicher kennst.', { difficulty: 'normal', skills: ['knowledge', 'exploration'] }),
  a('nature', 'nat-rain-walk', 'Regenspaziergang', 'Geh raus, wenn es regnet. Mit Absicht.', { difficulty: 'easy', skills: ['mental', 'exploration'], minutes: 30 }),
  a('nature', 'nat-stargaze', 'Sternenhimmel', 'Leg dich nachts auf eine Wiese und zähl Sternschnuppen.', { difficulty: 'normal', skills: ['exploration', 'mental'], minutes: 60 }),
  a('nature', 'nat-river-source', 'Zur Quelle', 'Folge einem Bach bis zu seiner Quelle oder Mündung.', { difficulty: 'hard', minutes: 180 }),
  a('nature', 'nat-tree', 'Baum pflanzen', 'Pflanze einen Baum oder Strauch – bei einer Aktion oder im Garten.', { difficulty: 'normal', skills: ['exploration', 'social'], method: 'photo' }),
  a('nature', 'nat-beach', 'Strandtag', 'Ein ganzer Tag am Wasser – Buch, Snacks, Sonne.', { spot: 'water', difficulty: 'easy', skills: ['mental', 'exploration'], minutes: 300 }),
  a('nature', 'nat-autumn', 'Jahreszeiten-Foto', 'Fotografiere denselben Baum in jeder Jahreszeit. Start heute.', { spot: 'park', difficulty: 'easy', skills: ['creativity', 'discipline'] }),
  a('nature', 'nat-mushroom', 'Pilzwanderung', 'Geh mit einem Experten auf Pilzwanderung.', { difficulty: 'normal', skills: ['knowledge', 'exploration'], minutes: 180 }),
  a('nature', 'nat-hike-20', 'Große Wanderung', '20 Kilometer zu Fuß durch die Natur.', { difficulty: 'epic', skills: ['fitness', 'exploration'], value: { target: 20, unit: 'km' } }),
  a('nature', 'nat-garden', 'Gemeinschaftsgarten', 'Hilf einen Nachmittag in einem Gemeinschaftsgarten.', { difficulty: 'normal', skills: ['social', 'exploration'], minutes: 180 }),
  a('nature', 'nat-snow', 'Erster Schnee', 'Wenn der erste Schnee fällt: raus, Schneemann oder Schneeengel.', { difficulty: 'easy', skills: ['exploration', 'creativity'], method: 'photo' }),
  a('nature', 'nat-sounds', 'Naturklänge', 'Nimm zwei Minuten Naturgeräusche auf – ohne Verkehr.', { spot: 'park', difficulty: 'normal', skills: ['exploration', 'mental'] }),
  a('nature', 'nat-kayak', 'Kajak-Tour', 'Paddel eine Strecke auf einem Fluss oder See.', { spot: 'water', difficulty: 'hard', skills: ['fitness', 'exploration'], minutes: 180 }),
  a('nature', 'nat-viewpoint-hike', 'Aussicht verdienen', 'Erreiche einen Aussichtspunkt nur zu Fuß.', { spot: 'viewpoint', difficulty: 'normal', skills: ['fitness', 'exploration'] }),
  a('nature', 'nat-moon', 'Vollmondnacht', 'Mach bei Vollmond einen Spaziergang ohne Taschenlampe.', { difficulty: 'normal', skills: ['exploration', 'mental'], minutes: 45 }),

  // ---- nightlife
  a('night', 'night-rooftop-bar', 'Rooftop-Drinks', 'Eine Bar mit Aussicht – zum Sonnenuntergang.', { spot: 'bar', difficulty: 'easy', minutes: 120 }),
  a('night', 'night-club', 'Clubnacht', 'Eine Nacht in einem Club, in dem du noch nie warst.', { difficulty: 'normal', skills: ['social', 'exploration'], minutes: 300 }),
  a('night', 'night-jazz', 'Jazzkeller', 'Live-Jazz in einem kleinen Laden.', { spot: 'bar', difficulty: 'easy', skills: ['social', 'knowledge'], minutes: 150 }),
  a('night', 'night-food-crawl', 'Late-Night-Food', 'Die beste Mitternachtssnack-Bude der Stadt finden.', { spot: 'food', difficulty: 'easy', skills: ['social', 'exploration'] }),
  a('night', 'night-bar-crawl', 'Bar-Tour', 'Drei Bars, drei Viertel, eine Nacht.', { difficulty: 'normal', skills: ['social', 'exploration'], objectives: ['Bar 1', 'Bar 2', 'Bar 3'] }),
  a('night', 'night-open-air', 'Open-Air-Kino', 'Film unter freiem Himmel.', { spot: 'culture', difficulty: 'easy', minutes: 180 }),
  a('night', 'night-mocktail', 'Nüchtern feiern', 'Eine Partynacht komplett alkoholfrei – und trotzdem die beste.', { difficulty: 'normal', skills: ['social', 'discipline'] }),
  a('night', 'night-comedy', 'Stand-up-Comedy', 'Ab in eine Comedy-Show oder Open Mic.', { spot: 'culture', difficulty: 'easy', skills: ['social'], minutes: 120 }),
  a('night', 'night-neon-walk', 'Neon-Spaziergang', 'Lauf durch die Stadt, wenn alles leuchtet, und fang die Lichter ein.', { difficulty: 'easy', skills: ['exploration', 'creativity'], method: 'photo' }),
  a('night', 'night-quiz-win', 'Quiz-Champions', 'Gewinnt ein Kneipenquiz – oder werdet wenigstens nicht Letzter.', { spot: 'bar', difficulty: 'hard', skills: ['social', 'knowledge'] }),
  a('night', 'night-dance-class', 'Tanzabend', 'Salsa-, Swing- oder Tango-Abend für Anfänger.', { difficulty: 'normal', skills: ['social', 'fitness'], minutes: 150 }),
  a('night', 'night-sunrise-after', 'Bis zum Sonnenaufgang', 'Bleibt wach, bis die Sonne aufgeht – und schaut sie euch an.', { spot: 'viewpoint', difficulty: 'hard', skills: ['social', 'exploration'] }),
  a('night', 'night-games-bar', 'Spielebar', 'Kicker, Billard, Darts oder Arcade – Rematch garantiert.', { spot: 'bar', difficulty: 'easy', skills: ['social', 'fitness'], minutes: 120 }),
  a('night', 'night-theatre-late', 'Spätvorstellung', 'Theater, Konzert oder Lesung nach 21 Uhr.', { spot: 'culture', difficulty: 'normal', skills: ['social', 'knowledge'] }),
  a('night', 'night-home-party', 'Hausparty', 'Schmeiß eine kleine Party mit Playlist und Motto.', { difficulty: 'hard', skills: ['social', 'creativity'], objectives: ['Motto', 'Einladen', 'Playlist', 'Feiern', 'Aufräumen'] }),
  a('night', 'night-ride', 'Nachtfahrt', 'Eine Fahrt mit der letzten Bahn quer durch die Stadt.', { difficulty: 'easy', skills: ['exploration'] }),
  a('night', 'night-wine', 'Weinprobe', 'Probiert drei Weine oder alkoholfreie Alternativen und rankt sie.', { difficulty: 'easy', skills: ['social', 'knowledge'], objectives: ['Sorte 1', 'Sorte 2', 'Sorte 3', 'Ranking'] }),
  a('night', 'night-street-food', 'Nachtmarkt', 'Ein Nachtmarkt, Foodtruck-Abend oder Streetfood-Event.', { spot: 'market', difficulty: 'easy', skills: ['social', 'exploration'] }),

  // ---- reisen
  a('travel', 'tr-train-day', 'Zug ins Blaue', 'Nimm den nächsten Regionalzug und steig dort aus, wo es schön aussieht.', { difficulty: 'normal', minutes: 480 }),
  a('travel', 'tr-weekend-city', 'Städtetrip', 'Ein Wochenende in einer Stadt, in der du noch nie warst.', { difficulty: 'epic', skills: ['exploration', 'social'], objectives: ['Ziel', 'Unterkunft', 'Drei Highlights', 'Lokales Essen'] }),
  a('travel', 'tr-plan-dream', 'Traumreise planen', 'Plan deine Traumreise komplett durch – Route, Budget, Termine.', { difficulty: 'easy', skills: ['exploration', 'discipline'] }),
  a('travel', 'tr-pack-light', 'Nur Handgepäck', 'Verreise ein paar Tage nur mit einem Rucksack.', { difficulty: 'normal', skills: ['exploration', 'discipline'] }),
  a('travel', 'tr-phrases', 'Reise-Phrasen', 'Lern die 20 wichtigsten Sätze in der Sprache deines nächsten Ziels.', { difficulty: 'easy', skills: ['knowledge'], value: { target: 20, unit: 'Sätze' } }),
  a('travel', 'tr-hostel', 'Hostel-Erfahrung', 'Übernachte einmal im Hostel und lern jemanden kennen.', { difficulty: 'hard', skills: ['exploration', 'social'] }),
  a('travel', 'tr-neighbor-country', 'Grenzgänger', 'Mach einen Tagesausflug ins Nachbarland oder -bundesland.', { difficulty: 'hard', minutes: 600 }),
  a('travel', 'tr-postcards', 'Postkarten-Ritual', 'Schick von deiner nächsten Reise fünf echte Postkarten.', { difficulty: 'easy', skills: ['social', 'creativity'], value: { target: 5, unit: 'Postkarten' } }),
  a('travel', 'tr-local-guide', 'Wie ein Local', 'Lass dir an deinem Reiseziel von Einheimischen ein Restaurant empfehlen.', { difficulty: 'normal', skills: ['exploration', 'social'] }),
  a('travel', 'tr-night-train', 'Nachtzug', 'Reise einmal im Schlafwagen oder Nachtzug.', { difficulty: 'epic', skills: ['exploration'] }),
  a('travel', 'tr-sunrise-abroad', 'Sonnenaufgang auf Reisen', 'Steh auf Reisen einmal für den Sonnenaufgang auf.', { spot: 'viewpoint', difficulty: 'hard', skills: ['exploration', 'discipline'] }),
  a('travel', 'tr-journal', 'Reisetagebuch', 'Schreib auf deiner nächsten Reise jeden Tag eine Seite.', { difficulty: 'normal', skills: ['creativity', 'mental'] }),
  a('travel', 'tr-budget', 'Low-Budget-Trip', 'Ein Kurztrip für unter 100 Euro – alles inklusive.', { difficulty: 'hard', skills: ['exploration', 'discipline'] }),
  a('travel', 'tr-island', 'Inselurlaub', 'Mach Urlaub auf einer Insel – groß oder klein.', { difficulty: 'legendary', skills: ['exploration', 'mental'] }),
  a('travel', 'tr-museum-abroad', 'Museum am Reiseziel', 'Besuch an deinem Reiseziel das bekannteste Museum.', { spot: 'museum', difficulty: 'easy', skills: ['knowledge', 'exploration'] }),
  a('travel', 'tr-bike-tour', 'Radreise', 'Mehrere Tage mit dem Rad von Ort zu Ort.', { difficulty: 'legendary', skills: ['fitness', 'exploration'], value: { target: 150, unit: 'km' } }),
  a('travel', 'tr-map', 'Reisekarte', 'Markiere alle Orte, an denen du je warst, auf einer Karte.', { difficulty: 'mini', skills: ['creativity', 'mental'] }),
  a('travel', 'tr-roadtrip-plan', 'Roadtrip-Route', 'Plane eine Route mit fünf Stopps und fahrt sie gemeinsam ab.', { difficulty: 'epic', skills: ['exploration', 'social'], who: 'duo', objectives: ['Stopp 1', 'Stopp 2', 'Stopp 3', 'Stopp 4', 'Stopp 5'] }),

  // ---- geld & karriere
  a('money', 'mon-budget-app', 'Budget-Setup', 'Richte ein Haushaltsbuch oder eine Budget-App ein und trag einen Monat ein.', { difficulty: 'normal' }),
  a('money', 'mon-emergency', 'Notgroschen', 'Leg einen festen Betrag als Notfallreserve zur Seite.', { difficulty: 'hard', skills: ['discipline'] }),
  a('money', 'mon-cv', 'Lebenslauf-Update', 'Bring deinen Lebenslauf auf den neuesten Stand.', { difficulty: 'easy' }),
  a('money', 'mon-network', 'Netzwerk-Kaffee', 'Triff jemanden aus deiner Branche auf einen Kaffee.', { spot: 'cafe', difficulty: 'normal', skills: ['social', 'knowledge'], who: 'any' }),
  a('money', 'mon-salary', 'Gehalts-Recherche', 'Finde heraus, was deine Rolle am Markt wert ist.', { difficulty: 'easy', skills: ['knowledge'] }),
  a('money', 'mon-raise', 'Gehaltsgespräch', 'Bereite ein Gehaltsgespräch vor und führ es.', { difficulty: 'epic', skills: ['discipline', 'social'], objectives: ['Argumente sammeln', 'Termin', 'Gespräch'] }),
  a('money', 'mon-side-hustle', 'Side Hustle', 'Verdien deinen ersten Euro mit einer eigenen Idee.', { difficulty: 'hard', skills: ['creativity', 'discipline'] }),
  a('money', 'mon-save-week', 'Spar-Woche', 'Leg jeden Tag einen kleinen Betrag zurück – eine Woche lang.', { type: 'weekly', difficulty: 'normal', value: { target: 7, unit: 'Tage' } }),
  a('money', 'mon-taxes', 'Steuer-Boss', 'Mach deine Steuererklärung fertig.', { difficulty: 'epic' }),
  a('money', 'mon-insurance', 'Versicherungs-Check', 'Prüf deine Verträge auf doppelte oder unnötige Kosten.', { difficulty: 'normal' }),
  a('money', 'mon-skill-course', 'Karriere-Skill', 'Mach einen Online-Kurs, der dich im Job weiterbringt.', { difficulty: 'hard', skills: ['knowledge', 'discipline'] }),
  a('money', 'mon-linkedin', 'Profil polieren', 'Aktualisier dein Berufsprofil mit Foto und Erfolgen.', { difficulty: 'easy', skills: ['discipline', 'creativity'] }),
  a('money', 'mon-goals', 'Karriereziele', 'Schreib auf, wo du in einem, drei und fünf Jahren stehen willst.', { difficulty: 'easy', skills: ['mental', 'discipline'] }),
  a('money', 'mon-mentor', 'Mentor finden', 'Frag jemanden, ob er oder sie dich ein Stück begleiten möchte.', { difficulty: 'hard', skills: ['social', 'mental'], who: 'any' }),
  a('money', 'mon-sell-old', 'Altes zu Geld', 'Verkauf drei Dinge, die nur herumliegen.', { difficulty: 'normal', value: { target: 3, unit: 'Verkäufe' } }),
  a('money', 'mon-no-impulse', '48-Stunden-Regel', 'Eine Woche lang alles, was nicht nötig ist, erst nach 48 Stunden kaufen.', { type: 'weekly', difficulty: 'normal', skills: ['discipline', 'mental'] }),
  a('money', 'mon-invest', 'Erste Investition', 'Informier dich gründlich und triff eine bewusste Entscheidung zur Geldanlage.', { difficulty: 'hard', skills: ['knowledge', 'discipline'] }),
  a('money', 'mon-deep-work', 'Fokus-Block', 'Zwei Stunden konzentrierte Arbeit am wichtigsten Projekt – ohne Unterbrechung.', { spot: 'library', difficulty: 'normal', skills: ['discipline', 'knowledge'], minutes: 120 }),

  // ---- gutes tun
  a('good', 'good-blood', 'Blut spenden', 'Spende Blut – Leben retten in 60 Minuten.', { difficulty: 'hard', skills: ['social', 'discipline'], minutes: 60 }),
  a('good', 'good-donate-clothes', 'Kleiderspende', 'Bring eine Tüte gut erhaltener Kleidung zu einer Spendenstelle.', { difficulty: 'easy', skills: ['social', 'discipline'] }),
  a('good', 'good-help-neighbor', 'Nachbarschaftshilfe', 'Trag Einkäufe, gieß Blumen oder hilf beim Umzug.', { difficulty: 'easy' }),
  a('good', 'good-litter', 'Müll-Mission', 'Sammle auf deinem Weg zehn Teile Müll auf.', { difficulty: 'mini', value: { target: 10, unit: 'Teile' } }),
  a('good', 'good-animal-shelter', 'Tierheim-Gassi', 'Geh mit einem Hund aus dem Tierheim spazieren.', { difficulty: 'normal', skills: ['social', 'fitness'], minutes: 90 }),
  a('good', 'good-review', 'Lob verteilen', 'Schreib drei lokalen Läden eine ehrliche, gute Bewertung.', { difficulty: 'mini', value: { target: 3, unit: 'Bewertungen' } }),
  a('good', 'good-food-bank', 'Tafel-Schicht', 'Hilf eine Schicht bei einer Lebensmittelausgabe.', { difficulty: 'hard', skills: ['social', 'discipline'], minutes: 240 }),
  a('good', 'good-book-swap', 'Bücherschrank', 'Stell drei Bücher in einen öffentlichen Bücherschrank.', { difficulty: 'mini', skills: ['social', 'knowledge'] }),
  a('good', 'good-thank-you', 'Danke-Karte', 'Schreib jemandem, der dir geholfen hat, eine Karte.', { difficulty: 'easy', skills: ['social', 'creativity'] }),
  a('good', 'good-pay-forward', 'Kaffee vorbezahlen', 'Zahl im Café einen Kaffee für die nächste Person.', { spot: 'cafe', difficulty: 'mini' }),
  a('good', 'good-teach', 'Nachhilfe', 'Hilf jemandem eine Stunde beim Lernen.', { difficulty: 'normal', skills: ['social', 'knowledge'] }),
  a('good', 'good-register', 'Stammzellen-Register', 'Lass dich als Stammzellspender registrieren.', { difficulty: 'normal', skills: ['social'] }),
  a('good', 'good-park-clean', 'Park-Clean-up', 'Organisier eine Aufräumaktion im Park.', { spot: 'park', difficulty: 'hard', skills: ['social', 'discipline'], method: 'photo' }),
  a('good', 'good-elderly', 'Zeit schenken', 'Besuch einen älteren Menschen und hör einfach zu.', { difficulty: 'normal', skills: ['social', 'mental'] }),
  a('good', 'good-repair-cafe', 'Reparatur-Café', 'Bring etwas Kaputtes zum Reparatur-Café oder hilf dort mit.', { difficulty: 'normal', skills: ['social', 'knowledge'] }),
  a('good', 'good-no-plastic', 'Plastikfreie Woche', 'Eine Woche lang Einwegplastik vermeiden.', { type: 'weekly', difficulty: 'hard', skills: ['discipline'], value: { target: 7, unit: 'Tage' } }),
  a('good', 'good-donate', 'Spende', 'Spende einen Betrag an eine Organisation, die dir am Herzen liegt.', { difficulty: 'easy' }),
  a('good', 'good-library-donate', 'Wissen teilen', 'Spende Bücher an eine Bibliothek oder einen Bücherschrank.', { spot: 'library', difficulty: 'easy', skills: ['social', 'knowledge'] }),

  // ---- familie & freunde
  a('family', 'fam-call-parents', 'Anruf bei den Eltern', 'Ruf deine Eltern oder Großeltern an – einfach so.', { difficulty: 'mini', who: 'solo', type: 'personal' }),
  a('family', 'fam-dinner', 'Familienessen', 'Kocht oder esst zusammen – alle an einem Tisch.', { difficulty: 'normal', objectives: ['Einladen', 'Kochen', 'Gemeinsam essen'] }),
  a('family', 'fam-photos', 'Alte Fotos', 'Schaut euch alte Familienfotos an und lasst euch Geschichten erzählen.', { difficulty: 'easy', skills: ['social', 'knowledge'] }),
  a('family', 'fam-game', 'Spielenachmittag', 'Ein Klassiker-Brettspiel mit der Familie.', { difficulty: 'easy', minutes: 120 }),
  a('family', 'fam-zoo', 'Ausflug mit den Kleinen', 'Zoo, Spielplatz oder Museum mit Kindern aus der Familie.', { difficulty: 'normal', skills: ['social', 'exploration'], minutes: 240 }),
  a('family', 'fam-recipe-book', 'Familienkochbuch', 'Sammle fünf Familienrezepte in einem kleinen Buch.', { difficulty: 'hard', skills: ['social', 'creativity'], value: { target: 5, unit: 'Rezepte' } }),
  a('family', 'fam-visit', 'Besuch', 'Besuch jemanden aus der Familie, den du zu selten siehst.', { difficulty: 'normal', who: 'solo', type: 'personal' }),
  a('family', 'fam-tree', 'Stammbaum', 'Zeichnet euren Stammbaum so weit zurück, wie ihr kommt.', { difficulty: 'normal', skills: ['social', 'knowledge'], method: 'photo' }),
  a('family', 'fam-help', 'Helfende Hand', 'Hilf jemandem aus der Familie bei einem Projekt.', { difficulty: 'normal', method: 'creator' }),
  a('family', 'fam-friend-ritual', 'Freundschaftsritual', 'Gründet ein festes Ritual – einmal im Monat dasselbe Café, derselbe Abend.', { spot: 'cafe', difficulty: 'easy' }),
  a('family', 'fam-video-call', 'Fernbeziehung', 'Ein langes Videotelefonat mit jemandem, der weit weg wohnt.', { difficulty: 'mini', who: 'solo', type: 'personal' }),
  a('family', 'fam-birthday-list', 'Nie wieder vergessen', 'Trag alle wichtigen Geburtstage in deinen Kalender ein.', { difficulty: 'mini', who: 'solo', type: 'personal', skills: ['social', 'discipline'] }),
  a('family', 'fam-picnic', 'Großes Picknick', 'Ein Picknick mit Freunden und Familie im Park.', { spot: 'park', difficulty: 'normal', minutes: 180 }),
  a('family', 'fam-interview', 'Lebensgeschichte', 'Interviewe ein älteres Familienmitglied über sein Leben und nimm es auf.', { difficulty: 'hard', skills: ['social', 'knowledge'] }),
  a('family', 'fam-gift', 'Selbstgemachtes Geschenk', 'Mach jemandem ein Geschenk mit deinen eigenen Händen.', { difficulty: 'normal', skills: ['social', 'creativity'], method: 'photo' }),
  a('family', 'fam-sibling-day', 'Geschwister-Tag', 'Ein ganzer Tag nur mit Bruder, Schwester oder Cousin.', { difficulty: 'normal', minutes: 480 }),
  a('family', 'fam-sunday', 'Sonntagsausflug', 'Ein klassischer Sonntagsausflug zu einer Sehenswürdigkeit.', { spot: 'sight', difficulty: 'easy', minutes: 180 }),
  a('family', 'fam-letter', 'Echter Brief', 'Schreib einem Familienmitglied einen Brief per Post.', { difficulty: 'easy', skills: ['social', 'creativity'] }),
]

export const ACTIVITY = Object.fromEntries(ACTIVITIES.map((x) => [x.id, x])) as Record<string, Activity>
export const activitiesForSpot = (c: SpotCat) => ACTIVITIES.filter((x) => x.spot === c)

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
