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
export type BoardCat = 'duo' | 'fitness' | 'explore' | 'food' | 'creative' | 'mind' | 'learn' | 'social' | 'home' | 'challenge'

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
    ],
  },
]
