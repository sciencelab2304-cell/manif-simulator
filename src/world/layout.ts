import { MAPS, type MapDef } from './maps';

/**
 * Plan shared by every city: a street runs along -Z, the crowd starts in the north (z > 0)
 * and walks south towards the place (z < -200). The street widths come from the chosen map (`setMap`).
 */
export let map: MapDef = MAPS[0];
export let ROAD_HALF = 8; // carriageway: x in [-ROAD_HALF, ROAD_HALF]
export let FACADE_X = 14; // building facades at |x| = FACADE_X
export let SIDE = 12.5; // furthest x a prop or a pickup stands from the axis (just off the facades)
export const AVE_START = 50; // northern end (closing facade)
export const AVE_END = -200; // avenue opens on the place
export let CROSS_Z0 = -84; // cross street (or square) z in [CROSS_Z1, CROSS_Z0], x in [-CROSS_HALF_X, CROSS_HALF_X]
export let CROSS_Z1 = -98;
export let CROSS_HALF_X = 60;
export const PLACE_Z0 = -200;
export const PLACE_Z1 = -290;
export const PLACE_HALF_X = 55;
export const MONUMENT = { x: 0, z: -248, r: 5 };

export const CRS_LINE_Z = -150; // initial police line
export const BREACH_STEP = 17; // the line falls back this far when the protesters' push gauge is full
export const VAN_Z = -166;
export const TRUCK_Z = -180;
export const OBJECTIVE = { x: 0, z: -228, r: 18 }; // protester goal on the place
export const HOLD_SECONDS = 6; // a protester player must stay that long on it to win
export const PLACE_OPENS = 240; // before that the place cannot be taken: the march must first make it go wrong
export const EVAC_PROTEST = { x: 0, z: 46 };
export const EVAC_POLICE = { x: 4, z: -196 };
export const MATCH_SECONDS = 600; // police must hold for 10 minutes
/** In-game time (hours) after t seconds: a match lasts 3h30 of the city's day, from the map's start hour. */
export const hourAt = (t: number) => map.startHour + 3.5 * t / MATCH_SECONDS;
/** Protesters this close to the police line (or past it): the police may use force without waiting for the warnings. */
export const NO_GO = 10;
export const CHASE_BURST = 8; // seconds a CRS outruns a sprinting protester before tiring

/**
 * Raised walkways along the facades (side -1 = west, 1 = east): stairs against the wall starting at z0, then a deck
 * DECK_Y high (a head above the crowd) running to z1. Two on the protesters' side of the line, one behind it.
 */
export const DECK_Y = 3;
export const DECK_W = 2.2; // from the facade
export const STAIR_W = 1.3;
export let WALKWAYS: { side: number; z0: number; z1: number }[] = [];
export const underWalkway = (x: number, z: number, margin = 0) => WALKWAYS.some((w) => Math.sign(x) === w.side
  && Math.abs(x) > FACADE_X - DECK_W - margin && z > Math.min(w.z0, w.z1) - margin && z < Math.max(w.z0, w.z1) + margin);

export interface Rect { x0: number; x1: number; z0: number; z1: number } // x0<x1, z0<z1

export const WALKABLE: Rect[] = [];
/** Routes only players take (pontoons, traboules): shown on the minimap, out of the crowd's reach. */
export const PATHS: Rect[] = [];
/** Where those routes come out on the place: a squad of CRS waits there. */
export const EXITS: { x: number; z: number }[] = [];
/** The cross street (or square) at z in [CROSS_Z1, CROSS_Z0], with `m` metres of margin, on the maps that have one. */
export const nearCross = (z: number, m = 0) => map.cross && z < CROSS_Z0 + m && z > CROSS_Z1 - m;

/** Depth of the blocks along the street. */
export const BLOCK_D = 16;
/** Marseille: the harbour water east of the quay, a pontoon out in it joined to the quay by one jetty, its end opening on the place. */
export const WATER_W = 34;
export const PONTOON = { dx0: 8, dx1: 11, jettyZ: -30 }; // pontoon x from FACADE_X + dx0 to FACADE_X + dx1
/** Lyon: a lane behind the western blocks (x from -FACADE_X - BLOCK_D - LANE_W), reached from the street by covered passages. */
export const LANE_W = 5;
export const TRABOULES = [-35, -112]; // z of the passages' middles, 3 m wide

/** Sets the map of the next match (before the city is built). */
export function setMap(def: MapDef) {
  map = def; ROAD_HALF = def.road; FACADE_X = def.facade; SIDE = def.facade - 1.5;
  if (def.cross) ({ z0: CROSS_Z0, z1: CROSS_Z1, halfX: CROSS_HALF_X } = def.cross);
  WALKWAYS = def.walkways ? [{ side: -1, z0: -102, z1: -134 }, { side: 1, z0: -106, z1: -138 }, { side: 1, z0: -190, z1: -158 }] : [];
  WALKABLE.splice(0, WALKABLE.length,
    { x0: -FACADE_X + 0.4, x1: FACADE_X - 0.4, z0: AVE_END - 1, z1: AVE_START - 0.6 },
    { x0: -PLACE_HALF_X + 0.4, x1: PLACE_HALF_X - 0.4, z0: PLACE_Z1 + 0.4, z1: PLACE_Z0 });
  if (def.cross) WALKABLE.push({ x0: -CROSS_HALF_X + 0.4, x1: CROSS_HALF_X - 0.4, z0: CROSS_Z1 + 0.4, z1: CROSS_Z0 - 0.4 });
  PATHS.length = 0; EXITS.length = 0;
  if (def.quay) PATHS.push({ x0: FACADE_X + PONTOON.dx0, x1: FACADE_X + PONTOON.dx1, z0: PLACE_Z0, z1: PONTOON.jettyZ + 20 },
    { x0: FACADE_X, x1: FACADE_X + PONTOON.dx0, z0: PONTOON.jettyZ - 2, z1: PONTOON.jettyZ + 2 });
  if (def.quay) EXITS.push({ x: FACADE_X + (PONTOON.dx0 + PONTOON.dx1) / 2, z: PLACE_Z0 - 3 });
  if (def.traboules) {
    const x1 = -FACADE_X - BLOCK_D;
    PATHS.push({ x0: x1 - LANE_W, x1, z0: PLACE_Z0 - 2, z1: AVE_START });
    for (const z of TRABOULES) PATHS.push({ x0: x1, x1: -FACADE_X, z0: z - 1.5, z1: z + 1.5 });
    EXITS.push({ x: x1 - LANE_W / 2, z: PLACE_Z0 - 4 });
  }
}
setMap(map);

export function inRect(r: Rect, x: number, z: number) {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

export function isWalkable(x: number, z: number) {
  for (const r of WALKABLE) if (inRect(r, x, z)) return true;
  return false;
}

/** Push a point back inside the nearest walkable rectangle. */
export function clampWalkable(p: { x: number; z: number }) {
  if (isWalkable(p.x, p.z)) return;
  let best = Infinity, bx = p.x, bz = p.z;
  for (const r of WALKABLE) {
    const cx = Math.min(Math.max(p.x, r.x0), r.x1);
    const cz = Math.min(Math.max(p.z, r.z0), r.z1);
    const d = (cx - p.x) ** 2 + (cz - p.z) ** 2;
    if (d < best) { best = d; bx = cx; bz = cz; }
  }
  p.x = bx; p.z = bz;
}

export function onPlace(z: number) { return z < PLACE_Z0; }
