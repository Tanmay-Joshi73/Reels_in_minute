import * as THREE from "three";
import { easeInOutCubic, lerp, smooth } from "./math";
import type { Tier } from "./store";

type Key = { p: number; pos: [number, number, number]; look: [number, number, number]; fov: number };

/** Camera keyframes (desktop). DESIGN.md §3. */
export const CAMERA_KEYS: Key[] = [
  // 01 · slow dolly in on the monitor
  { p: 0.0, pos: [0, 2.85, 11.4], look: [0, 2.52, 0], fov: 34 },
  { p: 0.085, pos: [0, 2.62, 10.3], look: [0, 2.45, 0], fov: 34 },
  // 01 → 02 · one continuous move: ease back and up as the clip travels into
  // the editor's preview and the room builds around it
  { p: 0.175, pos: [0.55, 2.55, 7.1], look: [0, 1.85, 0], fov: 36 },
  // 02 · the editing workspace
  { p: 0.21, pos: [0.5, 2.6, 7.0], look: [0, 1.75, 0], fov: 36 },
  { p: 0.27, pos: [0.25, 2.25, 6.7], look: [0, 1.45, 0], fov: 36 },
  { p: 0.33, pos: [-0.2, 2.35, 6.7], look: [0, 1.7, 0], fov: 36 },
  { p: 0.39, pos: [-0.8, 2.45, 6.7], look: [-0.35, 1.85, 0], fov: 36 },
  { p: 0.44, pos: [0, 2.3, 6.8], look: [0, 1.95, 0], fov: 36 },
  // 03 · transformation
  { p: 0.5, pos: [0, 1.75, 6.7], look: [0, 2.0, 0], fov: 36 },
  { p: 0.62, pos: [0, 1.8, 6.8], look: [0, 2.0, 0], fov: 36 },
  // 04 · the phone, closer so it reads
  { p: 0.72, pos: [0, 2.1, 6.1], look: [0, 1.95, 0], fov: 35 },
  { p: 0.88, pos: [0, 2.15, 5.9], look: [0, 1.95, 0], fov: 35 },
  // 05 · pull back as the canvas recedes
  { p: 1.0, pos: [0, 2.6, 8.4], look: [0, 1.9, 0], fov: 37 },
];

const a = new THREE.Vector3();
const b = new THREE.Vector3();

/**
 * Sample the path at p. Writes into `pos` and `look`, returns fov.
 * Portrait viewports push the camera back so vertical subjects keep their
 * framing; the workspace (scene 02) needs extra room on narrow screens.
 */
export function sampleCamera(p: number, aspect: number, tier: Tier, pos: THREE.Vector3, look: THREE.Vector3) {
  let i = 0;
  while (i < CAMERA_KEYS.length - 2 && p > CAMERA_KEYS[i + 1].p) i++;
  const k0 = CAMERA_KEYS[i];
  const k1 = CAMERA_KEYS[i + 1];
  const t = easeInOutCubic(Math.min(1, Math.max(0, (p - k0.p) / (k1.p - k0.p))));

  pos.set(lerp(k0.pos[0], k1.pos[0], t), lerp(k0.pos[1], k1.pos[1], t), lerp(k0.pos[2], k1.pos[2], t));
  look.set(lerp(k0.look[0], k1.look[0], t), lerp(k0.look[1], k1.look[1], t), lerp(k0.look[2], k1.look[2], t));
  let fov = lerp(k0.fov, k1.fov, t);

  // Distance scaling for narrow viewports (keeps a 9:16 screen inside the frame).
  // The workspace (wide UI) needs room below ~1.62; vertical subjects only on
  // portrait-ish screens.
  const inWorkspace = smooth(p, 0.095, 0.175) * (1 - smooth(p, 0.44, 0.48));
  // Capped so portrait phones keep a readable preview (the timeline may crop at the edges).
  const need = lerp((1.45 / aspect) * 0.42, Math.min(1.62 / aspect, 1.75), inWorkspace);
  const k = Math.max(1, need);
  if (k > 1) {
    a.copy(pos).sub(look).multiplyScalar(k);
    pos.copy(look).add(a);
  }
  if (tier === "tablet") fov += 2;
  if (tier === "mobile") fov += 4;
  return fov;
}

export { a as _tmpA, b as _tmpB };
