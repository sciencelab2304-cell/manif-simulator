/**
 * The maps: same story (the march comes down a street towards a square held by the police), in six French cities.
 * `layout.ts` takes the street sizes of the chosen map; `city.ts` builds the streets and `landmarks.ts` the monuments.
 */
/** A street (or, with `plaza`, a square) across the avenue, z in [z1, z0], x in [-halfX, halfX]. */
export interface Cross { z0: number; z1: number; halfX: number; plaza?: boolean }
const CORDERIE: Cross = { z0: -84, z1: -98, halfX: 60 };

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
  landmarks: string[]; // monuments and street features (see `landmarks.ts`)
  cross?: Cross; // a cross street (or a square) across the avenue
  walkways: boolean; // raised walkways along the facades
  quay?: boolean; // harbour water instead of the eastern blocks, with a pontoon (see layout.ts)
  traboules?: boolean; // a lane behind the western blocks, reached through covered passages
}

export const MAPS: MapDef[] = [
  { id: 'paris', city: 'Paris', name: 'Avenue des Champs-Élysées', square: 'la place de l\'Étoile',
    desc: 'Une avenue haussmannienne qui s\'ouvre sur une grande place autour de la tour Eiffel (on peut monter au premier étage), puis file jusqu\'à l\'Arc de Triomphe.',
    level: 1, road: 10, facade: 18, storeys: 6, stones: ['#d9cfb6', '#e0d7c2', '#d2c6ab', '#e6ddc8'], startHour: 16.5, parked: true,
    cross: { z0: -30, z1: -110, halfX: 50, plaza: true }, walkways: false, landmarks: ['arc', 'eiffel', 'kiosques'] },
  { id: 'marseille', city: 'Marseille', name: 'Quai du Port', square: 'le Vieux-Port',
    desc: 'Le long du quai, l\'eau et les bateaux d\'un côté, jusqu\'au Vieux-Port. Un ponton caché mène derrière la ligne de CRS. La Bonne Mère veille.',
    level: 1, road: 7, facade: 13, storeys: 4, stones: ['#e0c9a0', '#d9b98c', '#e6d3b0', '#cfae86'], roof: 0xc8735a, startHour: 17.5, parked: true,
    walkways: false, quay: true, landmarks: ['ponton', 'vieuxport', 'garde'] },
  { id: 'lyon', city: 'Lyon', name: 'Rue de la République', square: 'la place Bellecour',
    desc: 'La « rue de la Ré », piétonne et étroite. Des traboules traversent les immeubles vers une ruelle parallèle qui débouche sur Bellecour. Fourvière domine.',
    level: 3, road: 5, facade: 10, storeys: 5, stones: ['#d8b48a', '#e3a873', '#c98f6b', '#e8c79e'], ground: 0xd08a62, startHour: 18.6, parked: false,
    walkways: false, traboules: true, landmarks: ['traboules', 'louis', 'fourviere'] },
  { id: 'bordeaux', city: 'Bordeaux', name: 'Cours du Chapeau-Rouge', square: 'la place de la Bourse',
    desc: 'Un large cours de pierre blonde coupé par une rue, un tram arrêté en travers du chemin, jusqu\'à la Bourse et son miroir d\'eau, de nuit.',
    level: 5, road: 9, facade: 15, storeys: 3, stones: ['#e6dcc4', '#ddd2b8', '#efe6d2', '#d8ccb0'], startHour: 21, parked: false,
    cross: CORDERIE, walkways: true, landmarks: ['tram', 'bourse', 'miroir', 'graces'] },
  { id: 'toulouse', city: 'Toulouse', name: 'Rue d\'Alsace-Lorraine', square: 'la place du Capitole',
    desc: 'Une rue de brique rose bordée d\'arcades où l\'on s\'abrite des tirs, coupée par une rue, jusqu\'au Capitole et sa croix occitane.',
    level: 7, road: 6, facade: 13, storeys: 4, stones: ['#c9735a', '#d4826a', '#b8654e', '#dd9077'], roof: 0xc8735a, ground: 0xe8dccb, startHour: 18, parked: false,
    cross: CORDERIE, walkways: false, landmarks: ['arcades', 'capitole', 'croix', 'sernin'] },
  { id: 'lille', city: 'Lille', name: 'Rue Faidherbe', square: 'la Grand\'Place',
    desc: 'Le marché de Noël : chalets, guirlandes et grande roue sur la Grand\'Place, autour de la colonne de la Déesse, sous le beffroi. Passerelles et rue transversale.',
    level: 10, road: 7, facade: 12, storeys: 4, stones: ['#b8704f', '#c9a26f', '#a85f44', '#d6b98c'], startHour: 17, parked: false,
    cross: CORDERIE, walkways: true, landmarks: ['noel', 'deesse', 'beffroi'] },
];
export const mapById = (id: string) => MAPS.find((m) => m.id === id) ?? MAPS[0];
