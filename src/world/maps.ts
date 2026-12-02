/**
 * The maps: same story (the march comes down a street towards a square held by the police), in six French cities.
 * `layout.ts` takes the street sizes of the chosen map; `city.ts` builds the streets and `landmarks.ts` the monuments.
 */
export interface MapDef {
  id: string;
  city: string;
  name: string; // the street the march comes down
  square: string; // where the march goes
  desc: string;
  level: number; // player level that unlocks it
  road: number; // half width of the carriageway
  facade: number; // facades at |x| = facade
  storeys: number; // building height (floors above the shops)
  stones: string[]; // facade colours
  roof?: number; // tint of the roofs (zinc by default)
  ground?: number; // tint of the paving of the place
  startHour: number; // in-game time at the start of the match (16.5 = 16h30)
  parked: boolean; // parked cars along the kerbs
  landmarks: string[]; // monuments on and behind the place (see `landmarks.ts`)
}

export const MAPS: MapDef[] = [
  { id: 'paris', city: 'Paris', name: 'Avenue des Champs-Élysées', square: 'la place de l\'Étoile',
    desc: 'Les Champs-Élysées jusqu\'à l\'Arc de Triomphe, la tour Eiffel au loin, en fin d\'après-midi.',
    level: 1, road: 8, facade: 14, storeys: 5, stones: ['#cfc3a9', '#d6ccb6', '#c8bba0', '#ddd2bc'], startHour: 16.5, parked: true, landmarks: ['arc', 'eiffel'] },
  { id: 'marseille', city: 'Marseille', name: 'La Canebière', square: 'le Vieux-Port',
    desc: 'La Canebière descend jusqu\'au Vieux-Port et son ombrière, sous le regard de la Bonne Mère.',
    level: 1, road: 8, facade: 13, storeys: 4, stones: ['#e0c9a0', '#d9b98c', '#e6d3b0', '#cfae86'], roof: 0xc8735a, startHour: 17.5, parked: true, landmarks: ['vieuxport', 'garde'] },
  { id: 'lyon', city: 'Lyon', name: 'Rue de la République', square: 'la place Bellecour',
    desc: 'La « rue de la Ré » jusqu\'à la place Bellecour et Louis XIV à cheval, sous la basilique de Fourvière, à la tombée du jour.',
    level: 2, road: 6, facade: 11, storeys: 5, stones: ['#d8b48a', '#e3a873', '#c98f6b', '#e8c79e'], ground: 0xd08a62, startHour: 18.6, parked: false, landmarks: ['louis', 'fourviere'] },
  { id: 'bordeaux', city: 'Bordeaux', name: 'Cours du Chapeau-Rouge', square: 'la place de la Bourse',
    desc: 'Le cours du Chapeau-Rouge jusqu\'à la place de la Bourse, sa fontaine et son miroir d\'eau, de nuit.',
    level: 3, road: 9, facade: 15, storeys: 3, stones: ['#e6dcc4', '#ddd2b8', '#efe6d2', '#d8ccb0'], startHour: 21, parked: true, landmarks: ['bourse', 'miroir', 'graces'] },
  { id: 'toulouse', city: 'Toulouse', name: 'Rue d\'Alsace-Lorraine', square: 'la place du Capitole',
    desc: 'La rue d\'Alsace-Lorraine jusqu\'au Capitole et sa croix occitane, dans la ville rose, au coucher du soleil.',
    level: 4, road: 7, facade: 12, storeys: 4, stones: ['#c9735a', '#d4826a', '#b8654e', '#dd9077'], roof: 0xc8735a, ground: 0xe8dccb, startHour: 18, parked: false, landmarks: ['capitole', 'croix', 'sernin'] },
  { id: 'lille', city: 'Lille', name: 'Rue Faidherbe', square: 'la Grand\'Place',
    desc: 'La rue Faidherbe jusqu\'à la Grand\'Place et la colonne de la Déesse, sous le beffroi, en fin de journée.',
    level: 5, road: 7, facade: 12, storeys: 4, stones: ['#b8704f', '#c9a26f', '#a85f44', '#d6b98c'], startHour: 17, parked: false, landmarks: ['deesse', 'beffroi'] },
];
export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
