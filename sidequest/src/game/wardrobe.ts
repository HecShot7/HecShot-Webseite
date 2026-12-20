/**
 * Wardrobe & shop catalog. Every piece a character can wear is an item.
 * Free starter items can be worn by everyone; the rest are bought with Credits
 * and may additionally require a level, completed missions or a duo level.
 *
 * Mirrored 1:1 in supabase/migrations/20261210000000_wardrobe.sql (checked by wardrobe.test.ts).
 */

export const SLOTS = [
  'skin', 'faceShape', 'build', 'eyes', 'eyeColor', 'brows', 'nose', 'lips', 'makeup', 'marks',
  'hair', 'hairColor', 'beard', 'top', 'tattoo', 'head', 'face', 'ear', 'neck', 'scene',
] as const
/** body features: always free, no shop */
export const BODY_SLOTS: Slot[] = ['skin', 'faceShape', 'build', 'nose', 'lips']
export type Slot = (typeof SLOTS)[number]
export type AvatarConfig = Record<Slot, string>
export type Rarity = 'basic' | 'common' | 'rare' | 'epic' | 'legendary'
export type StoreId = 'barber' | 'threads' | 'bling' | 'ink' | 'studio'

export interface Item {
  id: string
  slot: Slot
  name: string
  price: number
  rarity: Rarity
  minLevel?: number
  minMissions?: number
  minDuo?: number
  /** primary / secondary colour used by the renderer */
  c?: string
  c2?: string
}

export const SLOT_LABEL: Record<Slot, string> = {
  skin: 'Hautton',
  faceShape: 'Gesichtsform',
  build: 'Statur',
  eyes: 'Ausdruck',
  eyeColor: 'Augenfarbe',
  brows: 'Augenbrauen',
  nose: 'Nase',
  lips: 'Lippen',
  makeup: 'Make-up',
  marks: 'Narben & Details',
  tattoo: 'Tattoo',
  ear: 'Ohrschmuck',
  hair: 'Frisur',
  hairColor: 'Haarfarbe',
  beard: 'Bart',
  top: 'Outfit',
  head: 'Kopf',
  face: 'Brille',
  neck: 'Hals',
  scene: 'Kulisse',
}

export const STORES: { id: StoreId; name: string; tagline: string; slots: Slot[]; color: string; icon: string }[] = [
  { id: 'barber', name: 'Fade Street Barber', tagline: 'Frisuren, Farben, Bärte, Brauen', slots: ['hair', 'hairColor', 'beard', 'brows'], color: '#F498C3', icon: 'scissors' },
  { id: 'threads', name: 'Vice Threads', tagline: 'Jacken, Hemden, Statement-Pieces', slots: ['top'], color: '#A18AFF', icon: 'shirt' },
  { id: 'bling', name: 'Bling & Shades', tagline: 'Caps, Brillen, Ohrringe, Ketten', slots: ['head', 'face', 'ear', 'neck'], color: '#F2CE83', icon: 'gem' },
  { id: 'ink', name: 'Neon Ink Parlor', tagline: 'Tattoos, Make-up, Narben, Linsen', slots: ['tattoo', 'makeup', 'marks', 'eyeColor'], color: '#80D5AF', icon: 'sparkle' },
  { id: 'studio', name: 'Sunset Studio', tagline: 'Ausdruck & Kulisse für dein Porträt', slots: ['eyes', 'scene'], color: '#FFAD76', icon: 'camera' },
]

export const RARITY: Record<Rarity, { label: string; color: string }> = {
  basic: { label: 'Basic', color: '#A7A1B5' },
  common: { label: 'Common', color: '#80D5AF' },
  rare: { label: 'Rare', color: '#A18AFF' },
  epic: { label: 'Epic', color: '#F498C3' },
  legendary: { label: 'Legendary', color: '#F2CE83' },
}

const free = (slot: Slot, id: string, name: string, c?: string, c2?: string): Item => ({ id, slot, name, price: 0, rarity: 'basic', c, c2 })

export const ITEMS: Item[] = [
  // ---- skin (all free)
  free('skin', 'skin-1', 'Hell', '#F7D9C4'),
  free('skin', 'skin-2', 'Rosé', '#EBC1A0'),
  free('skin', 'skin-3', 'Gold', '#D49E79'),
  free('skin', 'skin-4', 'Bronze', '#B67C55'),
  free('skin', 'skin-5', 'Kakao', '#8D5A3B'),
  free('skin', 'skin-6', 'Espresso', '#5E3B27'),
  free('skin', 'skin-7', 'Pfirsich', '#F3C9A8'),
  free('skin', 'skin-8', 'Mokka', '#704532'),

  // ---- face shape, build (free body features)
  free('faceShape', 'shape-oval', 'Oval'),
  free('faceShape', 'shape-square', 'Kantig'),
  free('faceShape', 'shape-round', 'Rund'),
  free('faceShape', 'shape-heart', 'Herz'),
  free('faceShape', 'shape-long', 'Schmal'),
  free('faceShape', 'shape-strong', 'Markant'),
  free('build', 'build-slim', 'Schlank'),
  free('build', 'build-normal', 'Normal'),
  free('build', 'build-broad', 'Breit'),
  free('build', 'build-strong', 'Kräftig'),
  { id: 'build-hero', slot: 'build', name: 'Muskelpaket', price: 0, rarity: 'epic', minMissions: 40 },

  // ---- expression
  free('eyes', 'eyes-classic', 'Cool'),
  free('eyes', 'eyes-happy', 'Gute Laune'),
  free('eyes', 'eyes-chill', 'Chillig'),
  free('eyes', 'eyes-focus', 'Fokus'),
  free('eyes', 'eyes-smirk', 'Grinsen'),
  free('eyes', 'eyes-wink', 'Zwinkern'),
  { id: 'eyes-boss', slot: 'eyes', name: 'Boss-Blick', price: 180, rarity: 'common', minLevel: 2 },
  { id: 'eyes-star', slot: 'eyes', name: 'Sternenblick', price: 300, rarity: 'rare', minLevel: 5, c: '#F2CE83' },
  { id: 'eyes-neon', slot: 'eyes', name: 'Neon-Blick', price: 700, rarity: 'epic', minLevel: 12, c: '#F498C3' },

  // ---- eye colour
  free('eyeColor', 'eye-brown', 'Braun', '#6B4128'),
  free('eyeColor', 'eye-dark', 'Dunkel', '#2E1E17'),
  free('eyeColor', 'eye-hazel', 'Haselnuss', '#8C6A2E'),
  free('eyeColor', 'eye-green', 'Grün', '#4E8C5E'),
  free('eyeColor', 'eye-blue', 'Blau', '#4A7FC0'),
  free('eyeColor', 'eye-grey', 'Grau', '#7F8996'),
  { id: 'eye-amber', slot: 'eyeColor', name: 'Bernstein', price: 120, rarity: 'common', c: '#D9952B' },
  { id: 'eye-ice', slot: 'eyeColor', name: 'Eisblau', price: 260, rarity: 'rare', minLevel: 4, c: '#9FE3F5' },
  { id: 'eye-violet', slot: 'eyeColor', name: 'Violett', price: 260, rarity: 'rare', minLevel: 4, c: '#A18AFF' },
  { id: 'eye-split', slot: 'eyeColor', name: 'Zweifarbig', price: 500, rarity: 'epic', minLevel: 8, c: '#4A7FC0', c2: '#8C6A2E' },
  { id: 'eye-pink', slot: 'eyeColor', name: 'Neon Pink', price: 650, rarity: 'epic', minLevel: 10, c: '#F498C3' },
  { id: 'eye-gold', slot: 'eyeColor', name: 'Goldauge', price: 1200, rarity: 'legendary', minLevel: 20, c: '#F2CE83' },

  // ---- brows
  free('brows', 'brow-natural', 'Natürlich'),
  free('brows', 'brow-thick', 'Buschig'),
  free('brows', 'brow-thin', 'Schmal'),
  free('brows', 'brow-straight', 'Gerade'),
  free('brows', 'brow-arched', 'Geschwungen'),
  { id: 'brow-slit', slot: 'brows', name: 'Mit Schnitt', price: 90, rarity: 'common' },
  { id: 'brow-double', slot: 'brows', name: 'Doppelschnitt', price: 180, rarity: 'rare', minLevel: 3 },

  // ---- nose, lips (free body features)
  free('nose', 'nose-straight', 'Gerade'),
  free('nose', 'nose-small', 'Klein'),
  free('nose', 'nose-wide', 'Breit'),
  free('nose', 'nose-hook', 'Adler'),
  free('nose', 'nose-button', 'Stups'),
  free('nose', 'nose-boxer', 'Boxer'),
  free('lips', 'lips-natural', 'Natürlich'),
  free('lips', 'lips-full', 'Voll'),
  free('lips', 'lips-thin', 'Schmal'),
  free('lips', 'lips-wide', 'Breit'),

  // ---- make-up
  free('makeup', 'mk-none', 'Ohne'),
  free('makeup', 'mk-liner', 'Eyeliner'),
  free('makeup', 'mk-blush', 'Rouge', '#F07A8A'),
  { id: 'mk-wing', slot: 'makeup', name: 'Cat Eye', price: 80, rarity: 'common' },
  { id: 'mk-red', slot: 'makeup', name: 'Rote Lippen', price: 80, rarity: 'common', c: '#C62F45' },
  { id: 'mk-smokey', slot: 'makeup', name: 'Smokey Eyes', price: 150, rarity: 'common', c: '#3A2E48' },
  { id: 'mk-berry', slot: 'makeup', name: 'Beerenlippen', price: 150, rarity: 'common', c: '#7C2A4E' },
  { id: 'mk-neon', slot: 'makeup', name: 'Neon-Liner', price: 400, rarity: 'rare', minLevel: 5, c: '#F498C3' },
  { id: 'mk-glitter', slot: 'makeup', name: 'Glitzer', price: 600, rarity: 'epic', minLevel: 9, c: '#F2CE83' },
  { id: 'mk-war', slot: 'makeup', name: 'Kriegsbemalung', price: 900, rarity: 'epic', minLevel: 14, c: '#13121A' },
  { id: 'mk-chrome', slot: 'makeup', name: 'Chrom-Lippen', price: 1400, rarity: 'legendary', minLevel: 22, c: '#C9D3E6' },

  // ---- marks
  free('marks', 'mark-none', 'Ohne'),
  free('marks', 'mark-freckles', 'Sommersprossen'),
  free('marks', 'mark-mole', 'Leberfleck'),
  { id: 'mark-plaster', slot: 'marks', name: 'Pflaster', price: 60, rarity: 'common' },
  { id: 'mark-scar', slot: 'marks', name: 'Narbe Wange', price: 150, rarity: 'common' },
  { id: 'mark-eyescar', slot: 'marks', name: 'Narbe übers Auge', price: 350, rarity: 'rare', minLevel: 5 },
  { id: 'mark-tear', slot: 'marks', name: 'Tränen-Tattoo', price: 500, rarity: 'rare', minLevel: 8 },
  { id: 'mark-star', slot: 'marks', name: 'Stern-Tattoo', price: 700, rarity: 'epic', minLevel: 11, c: '#F498C3' },

  // ---- hair styles
  free('hair', 'hair-buzz', 'Buzz'),
  free('hair', 'hair-side', 'Seitenscheitel'),
  free('hair', 'hair-curls', 'Locken'),
  free('hair', 'hair-long', 'Lang'),
  free('hair', 'hair-bun', 'Dutt'),
  free('hair', 'hair-mohawk', 'Iro'),
  free('hair', 'hair-none', 'Glatze'),
  { id: 'hair-undercut', slot: 'hair', name: 'Undercut', price: 120, rarity: 'common' },
  { id: 'hair-afro', slot: 'hair', name: 'Afro', price: 150, rarity: 'common' },
  { id: 'hair-ponytail', slot: 'hair', name: 'Pferdeschwanz', price: 150, rarity: 'common' },
  { id: 'hair-flattop', slot: 'hair', name: 'Flat Top', price: 260, rarity: 'rare', minLevel: 3 },
  { id: 'hair-spacebuns', slot: 'hair', name: 'Space Buns', price: 320, rarity: 'rare', minLevel: 5 },
  { id: 'hair-wolf', slot: 'hair', name: 'Wolf Cut', price: 380, rarity: 'rare', minLevel: 8 },
  { id: 'hair-pompadour', slot: 'hair', name: 'Pompadour', price: 800, rarity: 'epic', minLevel: 15 },
  free('hair', 'hair-fade', 'Skin Fade'),
  { id: 'hair-slick', slot: 'hair', name: 'Slick Back', price: 160, rarity: 'common' },
  { id: 'hair-bob', slot: 'hair', name: 'Bob', price: 160, rarity: 'common' },
  { id: 'hair-braids', slot: 'hair', name: 'Box Braids', price: 300, rarity: 'rare', minLevel: 3 },
  { id: 'hair-dreads', slot: 'hair', name: 'Dreads', price: 300, rarity: 'rare', minLevel: 4 },

  // ---- hair colours
  free('hairColor', 'hc-black', 'Schwarz', '#1B1922'),
  free('hairColor', 'hc-brown', 'Braun', '#5A3A24'),
  free('hairColor', 'hc-blonde', 'Blond', '#E3BC77'),
  free('hairColor', 'hc-pink', 'Vice Pink', '#F498C3'),
  free('hairColor', 'hc-violet', 'Neon Violet', '#A18AFF'),
  free('hairColor', 'hc-white', 'Platin', '#E9E6EF'),
  { id: 'hc-red', slot: 'hairColor', name: 'Feuerrot', price: 90, rarity: 'common', c: '#D9483B' },
  { id: 'hc-mint', slot: 'hairColor', name: 'Mint', price: 90, rarity: 'common', c: '#80D5AF' },
  { id: 'hc-cyan', slot: 'hairColor', name: 'Ocean Cyan', price: 220, rarity: 'rare', minLevel: 4, c: '#5FD3E8' },
  { id: 'hc-gold', slot: 'hairColor', name: 'Blattgold', price: 600, rarity: 'epic', minLevel: 10, c: '#F2CE83', c2: '#C9962F' },
  { id: 'hc-sunset', slot: 'hairColor', name: 'Sunset Fade', price: 1500, rarity: 'legendary', minLevel: 20, c: '#F498C3', c2: '#FFAD76' },

  // ---- beards
  free('beard', 'beard-none', 'Ohne'),
  free('beard', 'beard-stubble', 'Dreitagebart'),
  { id: 'beard-moustache', slot: 'beard', name: 'Schnurrbart', price: 80, rarity: 'common' },
  { id: 'beard-goatee', slot: 'beard', name: 'Ziegenbart', price: 100, rarity: 'common' },
  { id: 'beard-full', slot: 'beard', name: 'Vollbart', price: 240, rarity: 'rare', minLevel: 3 },

  // ---- tops
  free('top', 'top-jacket', 'Jacke', '#2f2c3d', '#F498C3'),
  free('top', 'top-hoodie', 'Hoodie', '#A18AFF', '#7d68d9'),
  free('top', 'top-tank', 'Tank', '#80D5AF'),
  free('top', 'top-shirt', 'Hemd', '#FFAD76', '#F498C3'),
  { id: 'top-tee', slot: 'top', name: 'Sunset Tee', price: 100, rarity: 'common', c: '#F3EFEF', c2: '#FFAD76' },
  { id: 'top-bomber', slot: 'top', name: 'Bomberjacke', price: 180, rarity: 'common', c: '#3E4A3A', c2: '#FFAD76' },
  { id: 'top-track', slot: 'top', name: 'Trainingsjacke', price: 300, rarity: 'rare', minLevel: 3, c: '#252330', c2: '#80D5AF' },
  { id: 'top-hawaii', slot: 'top', name: 'Palmenhemd', price: 350, rarity: 'rare', minLevel: 4, c: '#5FD3E8', c2: '#13121A' },
  { id: 'top-leather', slot: 'top', name: 'Lederjacke', price: 420, rarity: 'rare', minLevel: 6, c: '#1B1922', c2: '#6B6478' },
  { id: 'top-suit', slot: 'top', name: 'Night Suit', price: 900, rarity: 'epic', minLevel: 12, c: '#2A2540', c2: '#F498C3' },
  { id: 'top-racer', slot: 'top', name: 'Neon Racer', price: 1100, rarity: 'epic', minLevel: 15, c: '#13121A', c2: '#F498C3' },
  { id: 'top-gold', slot: 'top', name: 'Goldenes Sakko', price: 2500, rarity: 'legendary', minLevel: 25, c: '#F2CE83', c2: '#C9962F' },
  { id: 'top-crew', slot: 'top', name: 'Crew-Trikot', price: 0, rarity: 'rare', minDuo: 3, c: '#A18AFF', c2: '#F3EFEF' },
  { id: 'top-mvp', slot: 'top', name: 'MVP-Trikot', price: 0, rarity: 'epic', minMissions: 25, c: '#F498C3', c2: '#F2CE83' },
  { id: 'top-turtle', slot: 'top', name: 'Rollkragen', price: 120, rarity: 'common', c: '#1B1922', c2: '#3A3650' },
  { id: 'top-denim', slot: 'top', name: 'Jeansjacke', price: 200, rarity: 'common', c: '#4A6A9E', c2: '#F3EFEF' },
  { id: 'top-vest', slot: 'top', name: 'Weste', price: 250, rarity: 'common', minLevel: 2, c: '#3A3650', c2: '#F3EFEF' },
  { id: 'top-puffer', slot: 'top', name: 'Puffer', price: 380, rarity: 'rare', minLevel: 5, c: '#FFAD76', c2: '#13121A' },
  { id: 'top-kimono', slot: 'top', name: 'Seiden-Kimono', price: 1200, rarity: 'epic', minLevel: 16, c: '#13121A', c2: '#F498C3' },

  // ---- tattoos
  free('tattoo', 'tat-none', 'Ohne'),
  free('tattoo', 'tat-dots', 'Punkte'),
  { id: 'tat-rose', slot: 'tattoo', name: 'Rose', price: 200, rarity: 'common', c: '#D9483B' },
  { id: 'tat-stars', slot: 'tattoo', name: 'Sterne', price: 200, rarity: 'common' },
  { id: 'tat-script', slot: 'tattoo', name: 'Schriftzug', price: 350, rarity: 'rare', minLevel: 4 },
  { id: 'tat-wings', slot: 'tattoo', name: 'Flügel', price: 450, rarity: 'rare', minLevel: 7 },
  { id: 'tat-tiger', slot: 'tattoo', name: 'Tiger', price: 900, rarity: 'epic', minLevel: 12, c: '#FFAD76' },
  { id: 'tat-dragon', slot: 'tattoo', name: 'Drache', price: 1600, rarity: 'legendary', minLevel: 20, c: '#80D5AF' },
  { id: 'tat-crew', slot: 'tattoo', name: 'Crew-Tattoo', price: 0, rarity: 'rare', minDuo: 4, c: '#A18AFF' },

  // ---- head
  free('head', 'head-none', 'Ohne'),
  free('head', 'head-cap', 'Cap', '#A18AFF', '#7d68d9'),
  free('head', 'head-phones', 'Kopfhörer', '#F498C3'),
  { id: 'head-beanie', slot: 'head', name: 'Beanie', price: 90, rarity: 'common', c: '#FFAD76' },
  { id: 'head-bandana', slot: 'head', name: 'Bandana', price: 110, rarity: 'common', c: '#D9483B' },
  { id: 'head-bucket', slot: 'head', name: 'Bucket Hat', price: 260, rarity: 'rare', minLevel: 4, c: '#80D5AF' },
  { id: 'head-visor', slot: 'head', name: 'Neon-Visor', price: 750, rarity: 'epic', minLevel: 10, c: '#F498C3' },
  { id: 'head-crown', slot: 'head', name: 'Krone', price: 3000, rarity: 'legendary', minLevel: 30, c: '#F2CE83' },
  { id: 'head-snap', slot: 'head', name: 'Snapback', price: 120, rarity: 'common', c: '#13121A', c2: '#F498C3' },
  { id: 'head-fedora', slot: 'head', name: 'Fedora', price: 450, rarity: 'rare', minLevel: 6, c: '#2A2540', c2: '#F498C3' },

  // ---- face
  free('face', 'face-none', 'Ohne'),
  free('face', 'face-shades', 'Sonnenbrille'),
  { id: 'face-round', slot: 'face', name: 'Rundbrille', price: 120, rarity: 'common', c: '#F2CE83' },
  { id: 'face-heart', slot: 'face', name: 'Herzbrille', price: 280, rarity: 'rare', minLevel: 3, c: '#F498C3' },
  { id: 'face-aviator', slot: 'face', name: 'Aviator', price: 300, rarity: 'rare', minLevel: 5, c: '#F2CE83' },
  { id: 'face-led', slot: 'face', name: 'LED-Brille', price: 850, rarity: 'epic', minLevel: 14, c: '#5FD3E8' },

  // ---- ears
  free('ear', 'ear-none', 'Ohne'),
  free('ear', 'ear-stud', 'Stecker', '#E9E6EF'),
  { id: 'ear-hoops', slot: 'ear', name: 'Creolen', price: 90, rarity: 'common', c: '#F2CE83' },
  { id: 'ear-cross', slot: 'ear', name: 'Kreuz', price: 150, rarity: 'common', c: '#E9E6EF' },
  { id: 'ear-multi', slot: 'ear', name: 'Mehrfach-Piercing', price: 240, rarity: 'rare', minLevel: 3, c: '#E9E6EF' },
  { id: 'ear-pearl', slot: 'ear', name: 'Perle', price: 280, rarity: 'rare', minLevel: 4, c: '#F3EFEF' },
  { id: 'ear-feather', slot: 'ear', name: 'Feder', price: 350, rarity: 'rare', minLevel: 6, c: '#80D5AF' },
  { id: 'ear-diamond', slot: 'ear', name: 'Diamant', price: 900, rarity: 'epic', minLevel: 12, c: '#9FE3F5' },
  { id: 'ear-gold', slot: 'ear', name: 'Goldcreolen XL', price: 1300, rarity: 'legendary', minLevel: 18, c: '#F2CE83' },

  // ---- neck
  free('neck', 'neck-none', 'Ohne'),
  free('neck', 'neck-chain', 'Kette', '#F2CE83'),
  { id: 'neck-scarf', slot: 'neck', name: 'Schal', price: 140, rarity: 'common', c: '#FFAD76' },
  { id: 'neck-palm', slot: 'neck', name: 'Palmen-Anhänger', price: 260, rarity: 'rare', minLevel: 4, c: '#F2CE83' },
  { id: 'neck-gold', slot: 'neck', name: 'Dicke Goldkette', price: 1000, rarity: 'epic', minLevel: 12, c: '#F2CE83' },
  { id: 'neck-choker', slot: 'neck', name: 'Choker', price: 90, rarity: 'common', c: '#13121A' },
  { id: 'neck-tags', slot: 'neck', name: 'Dog Tags', price: 200, rarity: 'rare', minLevel: 3, c: '#C9D3E6' },

  // ---- scenes
  free('scene', 'scene-dusk', 'Dämmerung', '#F498C3', '#A18AFF'),
  free('scene', 'scene-peach', 'Pfirsich', '#FFAD76', '#F498C3'),
  free('scene', 'scene-violet', 'Violett', '#A18AFF', '#2b2547'),
  free('scene', 'scene-mint', 'Mint', '#80D5AF', '#A18AFF'),
  free('scene', 'scene-gold', 'Goldstunde', '#F2CE83', '#FFAD76'),
  free('scene', 'scene-night', 'Nacht', '#3a3650', '#252330'),
  { id: 'scene-palms', slot: 'scene', name: 'Palmen-Sunset', price: 350, rarity: 'rare', minLevel: 3, c: '#FFAD76', c2: '#F498C3' },
  { id: 'scene-skyline', slot: 'scene', name: 'Skyline', price: 400, rarity: 'rare', minLevel: 6, c: '#2b2547', c2: '#F498C3' },
  { id: 'scene-grid', slot: 'scene', name: 'Neon-Grid', price: 900, rarity: 'epic', minLevel: 10, c: '#13121A', c2: '#A18AFF' },
  { id: 'scene-duo', slot: 'scene', name: 'Duo-Sunset', price: 0, rarity: 'epic', minDuo: 5, c: '#F2CE83', c2: '#F498C3' },
  { id: 'scene-legend', slot: 'scene', name: 'Hall of Fame', price: 2000, rarity: 'legendary', minLevel: 30, c: '#F2CE83', c2: '#13121A' },
]

export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, Item>
export const itemsFor = (slot: Slot) => ITEMS.filter((i) => i.slot === slot)

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: 'skin-3',
  faceShape: 'shape-oval',
  build: 'build-normal',
  eyes: 'eyes-classic',
  eyeColor: 'eye-brown',
  brows: 'brow-natural',
  nose: 'nose-straight',
  lips: 'lips-natural',
  makeup: 'mk-none',
  marks: 'mark-none',
  hair: 'hair-side',
  hairColor: 'hc-black',
  beard: 'beard-none',
  top: 'top-jacket',
  tattoo: 'tat-none',
  head: 'head-none',
  face: 'face-none',
  ear: 'ear-none',
  neck: 'neck-none',
  scene: 'scene-dusk',
}

/** Is it a starter item everybody may wear without buying? */
export const isFree = (i: Item) => i.price === 0 && !i.minLevel && !i.minMissions && !i.minDuo

export interface UnlockProgress {
  level: number
  missions: number
  duo: number
}

/** null when unlocked, otherwise the first unmet requirement */
export function lockReason(i: Item, p: UnlockProgress): { text: string; have: number; need: number } | null {
  if (i.minLevel && p.level < i.minLevel) return { text: `Ab Level ${i.minLevel}`, have: p.level, need: i.minLevel }
  if (i.minMissions && p.missions < i.minMissions) return { text: `${i.minMissions} abgeschlossene Missionen`, have: p.missions, need: i.minMissions }
  if (i.minDuo && p.duo < i.minDuo) return { text: `Duo-Level ${i.minDuo}`, have: p.duo, need: i.minDuo }
  return null
}

/** wearable without buying: free starters, owned items, and unlocked reward items (price 0) */
export function canWear(i: Item, owned: ReadonlySet<string>, p: UnlockProgress) {
  return owned.has(i.id) || (i.price === 0 && !lockReason(i, p))
}

// ---- legacy (numeric) avatars from before the wardrobe ----
const LEGACY = {
  hair: ['hair-buzz', 'hair-side', 'hair-curls', 'hair-long', 'hair-bun', 'hair-mohawk', 'hair-none'],
  hairColor: ['hc-black', 'hc-brown', 'hc-blonde', 'hc-pink', 'hc-violet', 'hc-white'],
  top: ['top-jacket', 'top-hoodie', 'top-tank', 'top-shirt'],
  scene: ['scene-dusk', 'scene-peach', 'scene-violet', 'scene-mint', 'scene-gold', 'scene-night'],
}

/** Accepts anything stored (legacy numbers, partial or unknown ids) and returns a complete, valid config. */
export function normalizeAvatar(raw: unknown): AvatarConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out = { ...DEFAULT_AVATAR }
  const pick = (list: string[], v: unknown) => (typeof v === 'number' ? list[((v % list.length) + list.length) % list.length] : undefined)
  if (typeof r.skin === 'number') out.skin = `skin-${(r.skin % 6) + 1}`
  out.hair = pick(LEGACY.hair, r.hair) ?? out.hair
  out.hairColor = pick(LEGACY.hairColor, r.hairColor) ?? out.hairColor
  out.top = pick(LEGACY.top, r.outfit) ?? out.top
  out.scene = pick(LEGACY.scene, r.bg) ?? out.scene
  if (typeof r.accessory === 'number') {
    if (r.accessory === 1) out.face = 'face-shades'
    if (r.accessory === 2) out.head = 'head-cap'
    if (r.accessory === 3) out.head = 'head-phones'
    if (r.accessory === 4) out.neck = 'neck-chain'
  }
  for (const s of SLOTS) {
    const v = r[s]
    if (typeof v === 'string' && ITEM[v]?.slot === s) out[s] = v
  }
  return out
}

export function randomAvatar(): AvatarConfig {
  const out = { ...DEFAULT_AVATAR }
  for (const s of SLOTS) {
    const options = itemsFor(s).filter(isFree)
    out[s] = options[Math.floor(Math.random() * options.length)].id
  }
  // bald only now and then: most dice rolls should show off a hairstyle
  if (out.hair === 'hair-none' && Math.random() < 0.85) out.hair = DEFAULT_AVATAR.hair
  // keep extras occasional
  if (Math.random() < 0.6) out.head = 'head-none'
  if (Math.random() < 0.6) out.face = 'face-none'
  if (Math.random() < 0.7) out.neck = 'neck-none'
  if (Math.random() < 0.6) out.beard = 'beard-none'
  if (Math.random() < 0.7) out.makeup = 'mk-none'
  if (Math.random() < 0.6) out.marks = 'mark-none'
  if (Math.random() < 0.7) out.tattoo = 'tat-none'
  if (Math.random() < 0.5) out.ear = 'ear-none'
  return out
}

/** slots whose thumbnails crop to the head */
export const FACE_SLOTS: Slot[] = ['faceShape', 'eyes', 'eyeColor', 'brows', 'nose', 'lips', 'makeup', 'marks', 'hair', 'beard', 'head', 'face', 'ear']

export const storeFor = (slot: Slot): StoreId => STORES.find((s) => s.slots.includes(slot))?.id ?? 'studio'
/** route to an item in its shop */
export const shopLink = (i: Item) => `shop/${storeFor(i.slot)}?item=${i.id}`
