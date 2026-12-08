import * as THREE from 'three';
import { placardCanvas, placardTexture } from '../core/textures';

/** The protester's own placard: text and colours chosen in the menu, carried above the head, seen by the other players. */
export type Sign = [text: string, colour: number];
export const SIGN_MAX = 40;
export const SIGN_COLS: [name: string, bg: string, fg: string][] = [
  ['Carton', '#b08a5a', '#1a1410'], ['Blanc', '#f2efe6', '#b81d14'], ['Rouge', '#c0251c', '#ffffff'],
  ['Noir', '#1d1d1d', '#f2efe6'], ['Jaune', '#e3c11a', '#1d1d1d'], ['Vert', '#2f7a3a', '#ffffff'],
];
const KEY = 'manif-pancarte';

export function loadSign(): Sign {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (Array.isArray(s)) return clean(s as Sign); } catch { /* ignore */ }
  return ['ON LÂCHE RIEN', 0];
}
export function saveSign(s: Sign) { try { localStorage.setItem(KEY, JSON.stringify(clean(s))); } catch { /* ignore */ } }
/** Also applied to the placards of the other players, which come from the network. */
export const clean = ([t, c]: Sign): Sign => [String(t ?? '').slice(0, SIGN_MAX).trim(), Math.min(SIGN_COLS.length - 1, Math.max(0, Math.floor(+c) || 0))];

const colours = (c: number) => SIGN_COLS[c].slice(1) as [string, string];
export const signCanvas = ([t, c]: Sign) => placardCanvas(t, ...colours(c));

/** Board on a stick, the text on both faces; the stick's foot (the hand) is at the origin, the text faces +Z. */
export function signMesh(s: Sign) {
  const [t, c] = clean(s), g = new THREE.Group();
  const face = new THREE.MeshStandardMaterial({ map: placardTexture(t, ...colours(c)), roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 });
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.9, 0.035), wood); stick.position.y = 0.45;
  g.add(stick);
  for (const ry of [0, Math.PI]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.54), face);
    f.position.set(0, 0.95, ry ? -0.012 : 0.012); f.rotation.y = ry;
    g.add(f);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
