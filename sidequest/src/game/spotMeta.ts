/** Kinds of real places (hotspots, from OpenStreetMap) that missions can happen at. */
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

