import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ctx } from '../core/context';
import * as T from '../core/textures';
import { GeoBuilder, normGeo } from './geom';
import * as L from './layout';
import type { City } from './city';

/**
 * Famous monuments, modelled in code. A map lists the ones it shows (`MapDef.landmarks`): on the place (solid, the
 * crowd walks around them), closing it (`gap`: half width of the back facades they replace), or far behind it on
 * the skyline (no fog, so that they stay visible above the roofs).
 */
export interface Landmark { gap?: number; build(c: City): void }

const PZ = L.MONUMENT.z; // middle of the place
const BZ = L.PLACE_Z1; // back of the place
const SQ2 = Math.SQRT2;
const std = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
/** Lit at night (windows, golden statues, the Eiffel tower). */
const glow = (c: City, m: THREE.MeshStandardMaterial) => { c.glows.push(m); return m; };

/** Geometries grouped by material and merged into one mesh each. */
class Kit {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  constructor(private c: City, private shadow = true) {}
  add(m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0) {
    g.rotateY(ry).translate(x, y, z);
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m)!.push(normGeo(g));
  }
  /** Box standing on y0. */
  box(m: THREE.Material, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0) { this.add(m, new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z, ry); }
  /** Box the players and the crowd bump into. */
  solid(m: THREE.Material, x: number, y0: number, z: number, w: number, h: number, d: number) {
    this.box(m, x, y0, z, w, h, d);
    ctx.physics.addStaticBox(x, y0 + h / 2, z, w / 2, h / 2, d / 2);
    this.c.boxes.push({ x, z, hx: w / 2 + 0.3, hz: d / 2 + 0.3 });
  }
  /** Building block closing the place (a wall for the physics, a roof for the city's fires and decals). */
  block(m: THREE.Material, x0: number, x1: number, z0: number, z1: number, h: number) {
    this.box(m, (x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, h, z1 - z0);
    ctx.physics.addStaticBox((x0 + x1) / 2, h / 2, (z0 + z1) / 2, (x1 - x0) / 2, h / 2, (z1 - z0) / 2);
    this.c.buildingRects.push({ x0, x1, z0, z1 });
  }
  /** Row of windows on a facade facing +z. */
  windows(m: THREE.Material, x0: number, x1: number, z: number, y: number, w: number, h: number, step: number) {
    for (let x = x0 + step / 2; x < x1; x += step) this.add(m, new THREE.PlaneGeometry(w, h), x, y, z + 0.03);
  }
  done() {
    for (const [m, gs] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(gs), m);
      mesh.castShadow = this.shadow; mesh.receiveShadow = true;
      this.c.root.add(mesh);
    }
  }
}

/** Square frustum (tower section) from half width hw0 at y0 to hw1 at y1, faces along the axes. */
const frustum = (hw0: number, hw1: number, y0: number, y1: number, open = false) =>
  new THREE.CylinderGeometry(hw1 * SQ2, hw0 * SQ2, y1 - y0, 4, 1, open, Math.PI / 4).translate(0, (y0 + y1) / 2, 0);
/** Iron lattice material, `rx` x `ry` panels per face, lit gold at night when `lights`. */
function iron(c: City, color: number, rx: number, ry: number, arch = false, lights = false) {
  const t = T.latticeTexture(arch); t.repeat.set(4 * rx, ry);
  const m = std(color, { map: t, alphaTest: 0.5, side: THREE.DoubleSide, fog: false, metalness: 0.4, emissive: lights ? 0xffa53a : 0, emissiveMap: t });
  return lights ? glow(c, m) : m;
}
/** Hill on the horizon, its top at `top`. */
function hill(k: Kit, x: number, z: number, r: number, top: number, color: number) {
  k.add(std(color, { fog: false, roughness: 1 }), new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, top / r, 1), x, -2, z);
}
/** Flag on a pole (or hanging when `pole` is 0), colours from left to right. */
function flag(k: Kit, colors: number[], x: number, y: number, z: number, w: number, h: number, pole = 4) {
  const ms = colors.map((col) => std(col, { side: THREE.DoubleSide, roughness: 0.9 }));
  ms.forEach((m, i) => k.add(m, new THREE.PlaneGeometry(w / colors.length, h), x + (i + 0.5 - colors.length / 2) * w / colors.length, y + pole + h / 2, z));
  if (pole) k.add(std(0xdddddd, { metalness: 0.6 }), new THREE.CylinderGeometry(0.06, 0.06, pole + h, 6), x - w / 2, y + (pole + h) / 2, z);
}
const TRICOLORE = [0x1d3b8f, 0xf2f2f2, 0xc8202f];

// ------------------------------------------------------------------ Paris
/** Arc de Triomphe in the middle of the place de l'Étoile: walk under the great arch, a flag hangs from it. */
function arc(c: City) {
  const Z = PZ - 4, k = new Kit(c), stone = std(0xdcd2bb), carved = std(0xc2b69b), dark = std(0x2e2a24);
  const s = new THREE.Shape();
  s.moveTo(-12.25, 0); s.lineTo(-4, 0); s.lineTo(-4, 11); s.absarc(0, 11, 4, Math.PI, 0, true); s.lineTo(4, 0); s.lineTo(12.25, 0);
  s.lineTo(12.25, 27); s.lineTo(-12.25, 27); s.closePath();
  k.add(stone, new THREE.ExtrudeGeometry(s, { depth: 12, bevelEnabled: false, curveSegments: 16 }), 0, 0, Z - 6);
  k.box(stone, 0, 20.6, Z, 25.4, 1, 12.8); // cornice
  k.box(stone, 0, 26.6, Z, 25, 0.8, 12.6); // attic top
  for (const sx of [-1, 1]) {
    k.box(stone, sx * 8.1, 10.4, Z, 8.6, 0.6, 12.6); // impost band
    for (const sz of [-1, 1]) k.add(carved, new THREE.PlaneGeometry(5, 7.5), sx * 8.1, 5.5, Z + sz * 6.02, sz < 0 ? Math.PI : 0); // sculpted groups
    // the small side arches, seen as dark openings
    const a = new THREE.Shape(); a.moveTo(-2.5, 0); a.lineTo(2.5, 0); a.lineTo(2.5, 6.5); a.absarc(0, 6.5, 2.5, 0, Math.PI, false); a.closePath();
    k.add(dark, new THREE.ShapeGeometry(a, 10), sx * 12.27, 0, Z, sx * Math.PI / 2);
    ctx.physics.addStaticBox(sx * 8.125, 13.5, Z, 4.125, 13.5, 6);
    c.boxes.push({ x: sx * 8.125, z: Z, hx: 4.4, hz: 6.3 });
  }
  ctx.physics.addStaticBox(0, 21, Z, 4, 6, 6); // above the arch
  flag(k, TRICOLORE, 0, 5.5, Z, 6, 8.5, 0);
  k.done();
}

/** Eiffel tower on the skyline, south-west of the place, golden at night. */
function eiffel(c: City) {
  const k = new Kit(c, false), X = -95, Z = -560, col = 0x6e5340;
  const solid = glow(c, std(0x5a4334, { fog: false, emissive: 0xffa53a }));
  k.add(iron(c, col, 1, 1, true, true), frustum(30, 14, 0, 28, true), X, 0, Z);
  k.add(solid, new THREE.BoxGeometry(31, 2.6, 31), X, 29.3, Z);
  k.add(iron(c, col, 2, 2, false, true), frustum(13, 7.5, 30.6, 56, true), X, 0, Z);
  k.add(solid, new THREE.BoxGeometry(17, 2, 17), X, 57, Z);
  k.add(iron(c, col, 1, 4, false, true), frustum(7, 3.4, 58, 95, true), X, 0, Z);
  k.add(iron(c, col, 1, 6, false, true), frustum(3.4, 1.6, 95, 136, true), X, 0, Z);
  k.add(solid, new THREE.BoxGeometry(4.5, 5, 4.5), X, 138.5, Z);
  k.add(solid, new THREE.CylinderGeometry(0.3, 0.5, 22, 6), X, 152, Z);
  k.done();
}

// ------------------------------------------------------------------ Marseille
/** The Vieux-Port closes the place: quays, moored boats, Foster's mirror canopy, the old town along the water. */
function vieuxport(c: City) {
  const k = new Kit(c), stone = std(0xc9bea8), white = std(0xf0ede6, { roughness: 0.5 }), blue = std(0x1f4f8a, { roughness: 0.5 });
  const wood = std(0x8a6a48), mast = std(0xdddddd, { metalness: 0.5 }), roof = std(0xb9654c);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 600).rotateX(-Math.PI / 2), std(0x1d4d60, { roughness: 0.06, metalness: 0.5 }));
  water.position.set(0, -1.2, BZ - 300); c.root.add(water);
  const W = L.PLACE_HALF_X, Q = 330; // inner edge of the side quays, length of the harbour
  k.box(stone, 0, -1.6, BZ - 0.5, 2 * W, 1.6, 1); // main quay edge
  for (const s of [-1, 1]) {
    k.box(stone, s * (W + 8), -1.6, BZ - Q / 2, 16, 1.6, Q); // side quays
    // the old town along the quays
    for (let z = BZ - 6, i = 0; z > BZ - Q; z -= 24, i++) {
      const g = new GeoBuilder(), x0 = s < 0 ? -W - 34 : W + 16, h = 14 + (i % 3) * 3.1;
      g.box(x0, x0 + 18, 0, h, z - 22, z, T.FACADE_W, T.FACADE_H, false);
      k.add(c.facadeMats[(i + (s > 0 ? 1 : 0)) % c.facadeMats.length], g.build());
      k.box(roof, x0 + 9, h, z - 11, 18.6, 0.6, 22.6);
    }
    // moored boats, bow towards the middle of the harbour
    for (let z = BZ - 8; z > BZ - Q + 10; z -= 4.6) {
      const len = 6 + c.rnd() * 4, x = s * (W - len / 2 - 0.5);
      k.box(c.rnd() < 0.7 ? white : blue, x, -1.5, z, len, 1.3, 2.3);
      k.box(c.rnd() < 0.5 ? white : wood, x + s * 0.8, -0.2, z, len * 0.35, 0.8, 1.5);
      if (c.rnd() < 0.6) k.add(mast, new THREE.CylinderGeometry(0.05, 0.07, 10, 5), x - s * 0.5, 4.8, z);
    }
  }
  for (let x = -W + 3; x < W; x += 5) k.add(std(0x2b2b2b, { metalness: 0.5 }), new THREE.CylinderGeometry(0.22, 0.25, 0.6, 8), x, 0.3, BZ - 0.6); // bollards
  ctx.physics.addStaticBox(0, 1, BZ - 0.3, W + 16, 1, 0.3); // nobody falls in
  // the ombrière: a thin mirror roof on slender pillars, the crowd walks under it
  const Z = PZ - 20, mirror = std(0xe3eaee, { metalness: 1, roughness: 0.06 });
  k.box(mirror, 0, 6, Z, 34, 0.25, 14);
  for (const x of [-16, -5.3, 5.3, 16]) for (const dz of [-6.5, 6.5]) {
    k.add(mirror, new THREE.CylinderGeometry(0.15, 0.15, 6, 8), x, 3, Z + dz);
    ctx.physics.addStaticBox(x, 3, Z + dz, 0.15, 3, 0.15);
    c.circles.push({ x, z: Z + dz, r: 0.35 });
  }
  ctx.physics.addStaticBox(0, 6.1, Z, 17, 0.12, 7);
  k.done();
}

/** Notre-Dame de la Garde on its hill across the harbour, the golden Virgin on top of the bell tower, floodlit at night. */
function garde(c: City) {
  const k = new Kit(c, false), X = 40, Z = -780, Y = 56, S = 2.2; // S: drawn larger than life so that it reads from the place
  const white = glow(c, std(0xe8e2d2, { fog: false, emissive: 0x806a50 })), green = std(0x5f6f5c, { fog: false });
  const gold = glow(c, std(0xd8ac44, { fog: false, metalness: 1, roughness: 0.3, emissive: 0xffc860 }));
  hill(k, X, Z, 160, Y + 4, 0x9a9480);
  k.box(white, X, Y - 4, Z + 4, 30 * S, 16 * S, 13 * S); // nave and terrace
  k.add(white, new THREE.SphereGeometry(5 * S, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), X - 8 * S, Y - 4 + 16 * S, Z + 4);
  const tx = X + 10 * S, ty = Y - 4 + 10 * S;
  for (let i = 0; i < 11; i++) k.box(i % 2 ? green : white, tx, ty + i * 3 * S, Z + 4, 9 * S, 3 * S, 9 * S); // striped bell tower
  k.box(white, tx, ty + 33 * S, Z + 4, 7 * S, 6 * S, 7 * S);
  k.add(white, new THREE.CylinderGeometry(1.8 * S, 2.2 * S, 6 * S, 12), tx, ty + 42 * S, Z + 4);
  k.add(gold, new THREE.CylinderGeometry(0.7 * S, 1.3 * S, 7 * S, 10), tx, ty + 48.5 * S, Z + 4);
  k.add(gold, new THREE.SphereGeometry(0.75 * S, 10, 8), tx, ty + 52.6 * S, Z + 4);
  k.done();
}

// ------------------------------------------------------------------ Lyon
/** Louis XIV on horseback, in bronze on a stone pedestal, in the middle of Bellecour. */
function louis(c: City) {
  const Z = PZ, k = new Kit(c), stone = std(0xd3cab8), bronze = std(0x3f3b2e, { metalness: 0.8, roughness: 0.4 });
  k.solid(stone, 0, 0, Z, 13, 0.8, 7);
  k.solid(stone, 0, 0.8, Z, 10, 4.4, 4.6);
  const y = 5.2, C = (r0: number, r1: number, h: number, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg);
  k.add(bronze, C(1.05, 1.05, 3.6, 14).rotateZ(Math.PI / 2), 0, y + 3, Z); // body
  for (const x of [-1.8, 1.8]) k.add(bronze, new THREE.SphereGeometry(1.08, 12, 10), x, y + 3, Z);
  for (const [x, dz, raise] of [[-1.7, -0.5, 0], [-1.7, 0.5, 0], [1.6, -0.5, 0], [1.6, 0.5, 0.9]]) // legs, one front leg raised
    k.add(bronze, C(0.18, 0.22, 2.4).translate(0, -1.2, 0).rotateZ(raise), x, y + 2.4, Z + dz);
  k.add(bronze, C(0.45, 0.75, 2.4).rotateZ(-0.65), 2.7, y + 4.3, Z); // neck
  k.add(bronze, new THREE.BoxGeometry(1.7, 0.6, 0.55).rotateZ(-0.9), 3.5, y + 5, Z); // head
  k.add(bronze, C(0.12, 0.2, 2).rotateZ(0.45), -2.9, y + 2.4, Z); // tail
  k.add(bronze, C(0.38, 0.5, 1.8), -0.2, y + 4.8, Z); // the king
  k.add(bronze, new THREE.SphereGeometry(0.34, 12, 10), -0.2, y + 6, Z);
  k.add(bronze, C(0.11, 0.13, 1.7).rotateZ(-1.15), 0.55, y + 5.3, Z - 0.35); // arm and baton
  k.add(bronze, new THREE.BoxGeometry(0.2, 1.8, 1.3).rotateZ(0.35), -0.75, y + 4.6, Z); // cloak
  k.done();
}

/** Fourvière hill: the basilica and its four towers, floodlit at night, the iron tower next to it. */
function fourviere(c: City) {
  const k = new Kit(c, false), X = -60, Z = -660, Y = 52, S = 1.7;
  const white = glow(c, std(0xefe9dc, { fog: false, emissive: 0x806a50 })), slate = std(0x59626a, { fog: false });
  hill(k, X + 20, Z, 220, Y + 4, 0x6d7856);
  k.box(white, X, Y, Z, 40 * S, 17 * S, 18 * S);
  k.box(slate, X, Y + 17 * S, Z, 38 * S, 2.5 * S, 16 * S);
  k.add(white, new THREE.CylinderGeometry(9 * S, 9 * S, 15 * S, 16, 1, false, 0, Math.PI), X + 20 * S, Y + 7.5 * S, Z, Math.PI / 2); // apse
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.add(white, new THREE.CylinderGeometry(3.3 * S, 3.3 * S, 30 * S, 8), X + sx * 19 * S, Y + 15 * S, Z + sz * 9 * S);
    k.add(slate, new THREE.CylinderGeometry(0, 3.6 * S, 4 * S, 8), X + sx * 19 * S, Y + 32 * S, Z + sz * 9 * S);
  }
  k.add(iron(c, 0x8a8f94, 1, 5), frustum(6, 1, 0, 85, true), X + 110, Y - 4, Z);
  k.done();
}

// ------------------------------------------------------------------ Bordeaux
/** The Palais de la Bourse closes the place: pale stone, slate mansards, a pediment over the central pavilion. */
function bourse(c: City) {
  const k = new Kit(c), stone = std(0xe6dcc6), trim = std(0xd5c9ae), win = glow(c, std(0x262c33, { roughness: 0.25, emissive: 0xffc98a }));
  const slate = std(0xffffff, { map: T.mansardTexture(), roughness: 0.55, metalness: 0.45 });
  const blocks: [number, number, number, number][] = [[-50, -12, BZ, 15], [12, 50, BZ, 15], [-12, 12, BZ + 1.5, 19]];
  for (const [x0, x1, zf, h] of blocks) {
    k.block(stone, x0, x1, BZ - 16, zf, h);
    const m = new GeoBuilder(); m.mansard(x0 + 0.3, x1 - 0.3, BZ - 15.7, zf - 0.3, h, 4, 2.2, 12); k.add(slate, m.build());
    k.box(trim, (x0 + x1) / 2, h - 0.8, zf - 8, x1 - x0 + 0.6, 0.8, 16.6); // cornice
    k.box(trim, (x0 + x1) / 2, 4.6, zf - 8, x1 - x0 + 0.3, 0.4, 16.3); // string course
    k.windows(win, x0, x1, zf, 2.4, 2, 3.6, 4); // arcades
    k.windows(win, x0, x1, zf, 7.2, 1.5, 2.8, 4);
    k.windows(win, x0, x1, zf, 11.2, 1.4, 2.2, 4);
  }
  const p = new THREE.Shape(); p.moveTo(-12.5, 0); p.lineTo(12.5, 0); p.lineTo(0, 5); p.closePath();
  k.add(trim, new THREE.ExtrudeGeometry(p, { depth: 1, bevelEnabled: false }), 0, 19, BZ + 0.6);
  k.done();
}

/** The miroir d'eau: two centimetres of water mirroring the sky and the facades. */
function miroir(c: City) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(46, 18).rotateX(-Math.PI / 2), std(0x8a9caa, { metalness: 1, roughness: 0.04, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.position.set(0, 0.02, PZ - 25); m.receiveShadow = true; c.root.add(m);
}

/** Fontaine des Trois Grâces: a round basin, a pedestal, three bronze figures back to back. */
function graces(c: City) {
  const Z = PZ, k = new Kit(c), stone = std(0xd8ceba), bronze = std(0x3c4a3a, { metalness: 0.9, roughness: 0.35 });
  k.add(stone, new THREE.CylinderGeometry(5, 5.3, 0.8, 28), 0, 0.4, Z);
  k.add(std(0x6f8796, { metalness: 0.9, roughness: 0.05 }), new THREE.CylinderGeometry(4.7, 4.7, 0.06, 28), 0, 0.78, Z);
  k.add(stone, new THREE.CylinderGeometry(1.1, 1.4, 3, 12), 0, 2.3, Z);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, x = Math.sin(a) * 0.6, z = Z + Math.cos(a) * 0.6;
    k.add(bronze, new THREE.CylinderGeometry(0.3, 0.45, 2.3, 10), x, 4.95, z);
    k.add(bronze, new THREE.SphereGeometry(0.26, 10, 8), x, 6.35, z);
  }
  k.add(bronze, new THREE.SphereGeometry(0.6, 12, 8).scale(1, 0.7, 1), 0, 7, Z);
  k.done();
  ctx.physics.addStaticBox(0, 0.4, Z, 4.8, 0.4, 4.8);
  ctx.physics.addStaticBox(0, 3.5, Z, 1.2, 3.5, 1.2);
  c.boxes.push({ x: 0, z: Z, hx: 5.4, hz: 5.4 });
}

// ------------------------------------------------------------------ Toulouse
/** The Capitole closes the place: a long pink brick front, eight marble columns over the arcades of its centre. */
function capitole(c: City) {
  const k = new Kit(c), brick = std(0xc0674c), marble = std(0xead2c6, { roughness: 0.5 }), trim = std(0xe4d9c7);
  const win = glow(c, std(0x262a30, { roughness: 0.25, emissive: 0xffc98a })), slate = std(0x4f5860);
  const F = BZ + 2.5; // front of the central part
  k.block(brick, -52, -13, BZ - 14, BZ, 17);
  k.block(brick, 13, 52, BZ - 14, BZ, 17);
  k.block(brick, -13, 13, BZ - 14, F, 19);
  for (const [x0, x1, zf, h] of [[-52, -13, BZ, 17], [13, 52, BZ, 17], [-13, 13, F, 19]] as const) {
    k.box(trim, (x0 + x1) / 2, h - 0.9, zf - 7, x1 - x0 + 0.6, 0.9, 14.6);
    k.box(slate, (x0 + x1) / 2, h, zf - 7, x1 - x0 - 1, 2.4, 13);
    k.windows(win, x0, x1, zf, 2.3, 2.2, 3.4, 4.3);
    k.windows(win, x0, x1, zf, 8.2, 1.4, 2.6, 4.3);
    k.windows(win, x0, x1, zf, 12.6, 1.3, 2, 4.3);
  }
  k.box(trim, 0, 0, F + 0.6, 26, 5.4, 1.2); // arcaded base of the centre
  for (let i = 0; i < 8; i++) k.add(marble, new THREE.CylinderGeometry(0.5, 0.55, 11, 12), -10.5 + i * 3, 10.9, F + 0.8);
  k.box(marble, 0, 16.4, F + 0.6, 26, 1.6, 1.6); // entablature
  k.box(trim, 0, 19, F - 0.5, 26, 1.2, 1.2); // balustrade
  flag(k, TRICOLORE, 0, 20, F - 0.5, 3, 2);
  k.done();
}

/** The Occitan cross inlaid in the paving. */
function croix(c: City) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2),
    std(0xffffff, { map: T.occitanCrossTexture(), alphaTest: 0.5, metalness: 0.7, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.position.set(0, 0.02, PZ + 4); m.receiveShadow = true; c.root.add(m);
}

/** Bell tower of Saint-Sernin on the skyline: stacked octagonal brick tiers and a spire. */
function sernin(c: City) {
  const k = new Kit(c, false), X = 60, Z = -470, brick = std(0xb5634a, { fog: false }), stone = std(0xd9c9b0, { fog: false });
  k.box(brick, X, 0, Z, 22, 22, 60);
  for (let i = 0; i < 5; i++) {
    const r = 8 - i * 0.9;
    k.add(brick, new THREE.CylinderGeometry(r, r, 8.4, 8), X, 22 + i * 9 + 4.2, Z);
    k.add(stone, new THREE.CylinderGeometry(r + 0.4, r + 0.4, 0.6, 8), X, 22 + i * 9 + 8.7, Z);
  }
  k.add(stone, new THREE.CylinderGeometry(0, 3.6, 18, 8), X, 76, Z);
  k.done();
}

// ------------------------------------------------------------------ Lille
/** Colonne de la Déesse: a column with the golden goddess holding her torch. */
function deesse(c: City) {
  const Z = PZ, k = new Kit(c), stone = std(0xcdbf9f), gold = glow(c, std(0xc9a24a, { metalness: 1, roughness: 0.3, emissive: 0xffc860 }));
  k.solid(stone, 0, 0, Z, 9, 1.2, 9);
  k.box(stone, 0, 1.2, Z, 5, 2.5, 5);
  k.add(stone, new THREE.CylinderGeometry(1, 1.15, 16, 20), 0, 11.7, Z);
  k.box(stone, 0, 19.7, Z, 2.8, 0.8, 2.8);
  k.add(gold, new THREE.CylinderGeometry(0.45, 0.7, 2.6, 10), 0, 21.8, Z);
  k.add(gold, new THREE.SphereGeometry(0.33, 12, 10), 0, 23.4, Z);
  k.add(gold, new THREE.CylinderGeometry(0.12, 0.14, 1.6, 8).rotateZ(-0.35), 0.45, 23.7, Z);
  k.add(gold, new THREE.ConeGeometry(0.25, 0.6, 10), 0.75, 24.6, Z);
  k.done();
  ctx.physics.addStaticBox(0, 6, Z, 2.5, 6, 2.5);
}

/** The belfry of the town hall on the skyline: brick shaft, stone crown with turrets, clock faces. */
function beffroi(c: City) {
  const k = new Kit(c, false), X = 55, Z = -470, brick = std(0xa65a3f, { fog: false }), stone = std(0xd9cdb5, { fog: false });
  const clock = glow(c, std(0xf2eee2, { fog: false, emissive: 0xfff1d0 }));
  k.box(brick, X, 0, Z, 11, 72, 11);
  k.box(stone, X, 72, Z, 9, 10, 9);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.add(stone, new THREE.CylinderGeometry(1, 1, 8, 8), X + sx * 4.8, 78, Z + sz * 4.8);
    k.add(stone, new THREE.CylinderGeometry(0, 1.2, 3, 8), X + sx * 4.8, 83.5, Z + sz * 4.8);
  }
  k.add(stone, new THREE.CylinderGeometry(0, 6.2, 9, 4, 1, false, Math.PI / 4), X, 86.5, Z);
  k.add(stone, new THREE.CylinderGeometry(0.3, 0.5, 14, 6), X, 98, Z);
  for (let i = 0; i < 4; i++) k.add(clock, new THREE.CircleGeometry(2.4, 24).translate(0, 0, 5.53), X, 64, Z, i * Math.PI / 2);
  k.done();
}

export const LANDMARKS: Record<string, Landmark> = {
  arc: { build: arc }, eiffel: { build: eiffel },
  vieuxport: { gap: Infinity, build: vieuxport }, garde: { build: garde },
  louis: { build: louis }, fourviere: { build: fourviere },
  bourse: { gap: 50, build: bourse }, miroir: { build: miroir }, graces: { build: graces },
  capitole: { gap: 52, build: capitole }, croix: { build: croix }, sernin: { build: sernin },
  deesse: { build: deesse }, beffroi: { build: beffroi },
};
