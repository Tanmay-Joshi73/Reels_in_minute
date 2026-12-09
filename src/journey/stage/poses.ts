import * as THREE from "three";
import { journey } from "../store";
import { PHONE } from "../timeline";
import { easeOutBack, lerp, ramp, smooth } from "../math";

/**
 * Phone pose. The screen morphs in facing the viewer, swings out to ~35° as the
 * body builds around it, then turns back with a small overshoot and settles.
 */
export function phoneYaw(p: number) {
  const out = smooth(p, PHONE.turnOut[0], PHONE.turnOut[1]);
  const back = easeOutBack(ramp(p, PHONE.settle[0], PHONE.settle[1]), 1.9);
  return THREE.MathUtils.degToRad(35 * out * (1 - back));
}

export function phonePose(p: number, t: number, outPos: THREE.Vector3, outQuat: THREE.Quaternion) {
  const float = journey.freeze ? 0 : Math.sin(t * 0.9) * 0.025 * smooth(p, 0.72, 0.78);
  outPos.set(0, 1.95 + float, 0);
  outQuat.setFromEuler(new THREE.Euler(journey.freeze ? 0 : 0.03 * Math.sin(t * 0.6) * smooth(p, 0.72, 0.78), phoneYaw(p), 0));
}

/** Phone screen size (height) and its offset in front of the phone body. */
export const PHONE_SCREEN_H = 2.3;
export const PHONE_SCREEN_Z = 0.072;

export type Pose = { pos: THREE.Vector3; quat: THREE.Quaternion; h: number };

/** Live pose of the hero screen, written by HeroScreen each frame (read by Phone). */
export const heroPose: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), h: 1 };

export const ANCHORS = {
  // Scene 01: the clip on the filming phone. The whole phone is ~4.8 tall
  // (the clip 3.85), about 50% larger than the round-2 screen.
  studio: { pos: new THREE.Vector3(0, 2.66, 0), quat: new THREE.Quaternion(), h: 3.85 },
  preview: { pos: new THREE.Vector3(0, 2.42, -0.25), quat: new THREE.Quaternion(), h: 2.15 },
  transform: { pos: new THREE.Vector3(0, 2.0, 0), quat: new THREE.Quaternion(), h: 3.3 },
};

export const previewMobile = { pos: new THREE.Vector3(0, 2.55, -0.25), quat: new THREE.Quaternion(), h: 2.7 };

export function blendPose(a: Pose, b: Pose, t: number, out: Pose) {
  out.pos.lerpVectors(a.pos, b.pos, t);
  out.quat.slerpQuaternions(a.quat, b.quat, t);
  out.h = lerp(a.h, b.h, t);
}
