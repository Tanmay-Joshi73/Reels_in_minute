"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { journey, emit } from "../store";
import { sampleCamera } from "../camera";
import { copyWeight, pToScroll, scrollToP, stageP } from "../timeline";
import { BINARY_HOLE, BINARY_TRANSITION_ENABLED, paceBinaryHole } from "../backups/binary-transition/timeline";
import { drift } from "../math";
import { IDLE_LIFE, STORY_CATCH_UP, STORY_DAMPING, STORY_MAX_SPEED, STORY_TRAVEL_SPEED, TILT } from "@/src/components/motion/scrollSettings";
import { STAGE_HIDDEN, stageOpacity } from "../timeline";
import { upgradeOn } from "../upgrades";

/**
 * Drives the whole journey: damps p, moves the camera along the keyframed path
 * with a faint handheld drift and pointer parallax, and keeps the demand
 * frameloop alive only while something is still settling.
 */
export function Rig({ reducedDrift = false }: { reducedDrift?: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const pos = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const pointer = useRef({ x: 0, y: 0, cx: 0, cy: 0 });
  const lastEmitted = useRef(-1);
  const firstFrame = useRef(true);
  const frame = useRef(0);
  const breath = useRef(0);
  const idle = useRef(false);
  const idleTimer = useRef(0);

  useEffect(() => {
    journey.invalidate = () => invalidate();
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    // Device tilt steers the same parallax on touch devices (no permission prompt: where the browser
    // requires one, e.g. iOS, there are simply no events). Relative to the first reading.
    let base: [number, number] | null = null;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      base ??= [e.beta, e.gamma];
      const k = TILT.strength / TILT.range;
      pointer.current.x = THREE.MathUtils.clamp((e.gamma - base[1]) * k, -1, 1);
      pointer.current.y = THREE.MathUtils.clamp((e.beta - base[0]) * k, -1, 1);
      invalidate();
    };
    const tilt = upgradeOn("tilt") && window.matchMedia("(pointer: coarse)").matches;
    if (tilt) window.addEventListener("deviceorientation", onTilt);
    idle.current = upgradeOn("idleLife");
    invalidate();
    return () => {
      window.clearTimeout(idleTimer.current);
      window.removeEventListener("deviceorientation", onTilt);
      window.removeEventListener("pointermove", onMove);
      journey.invalidate = () => {};
    };
  }, [invalidate]);

  useFrame((state, delta) => {
    // Frame step cap: keeps the story in real time down to 12 fps (a busy phone), so it does not
    // fall behind the scroll and then rush to catch up; longer stalls still cannot cause a jump.
    const dt = Math.min(delta, 1 / 12);
    let busy = false; // something in the Rig still moving this frame

    // 1. Damp progress.
    const snapping = journey.snap || firstFrame.current;
    if (snapping) {
      journey.current = journey.target;
      journey.snap = false;
    } else {
      // Damped follow with a speed limit: a fast flick plays the story at a
      // readable pace instead of skipping transitions. Nav jumps travel faster.
      // The limit works on scroll distance, not story progress, so the
      // compressed bridge between Craft and Transform still plays as a quick dissolve.
      const from = pToScroll(journey.current);
      const to = pToScroll(journey.target);
      const gap = to - from;
      const travelling = performance.now() < journey.travelUntil;
      const inBinaryHole = BINARY_TRANSITION_ENABLED && !travelling && journey.current >= BINARY_HOLE.zoom[0] && journey.current <= BINARY_HOLE.fadeOut[1];
      const sdt = (inBinaryHole ? Math.min(delta, 1) : dt) * journey.timeScale;
      const damped = THREE.MathUtils.damp(from, to, STORY_DAMPING, sdt) - from;
      const limit = (travelling ? STORY_TRAVEL_SPEED : STORY_MAX_SPEED + Math.abs(gap) * STORY_CATCH_UP) * sdt;
      const next = scrollToP(from + Math.sign(damped) * Math.min(Math.abs(damped), limit));
      const destination = Math.abs(next - journey.target) < 1e-5 ? journey.target : next;
      journey.current = travelling || !BINARY_TRANSITION_ENABLED
        ? destination
        : paceBinaryHole(journey.current, destination, sdt);
    }
    const p = journey.current;
    if (Math.abs(p - journey.target) > 1e-5) { invalidate(); busy = true; }

    // Divider override decays back to the scroll-driven value after a drag.
    if (!journey.dragging && journey.splitWeight > 0) {
      journey.splitWeight = THREE.MathUtils.damp(journey.splitWeight, 0, 3, dt);
      if (journey.splitWeight < 0.002) journey.splitWeight = 0;
      invalidate();
      busy = true;
    }

    // 2. Camera (uses internal stageP so 3D scenes 03-07 align with the 10-scene timeline).
    const sp = stageP(p);
    const aspect = size.width / size.height;
    const fov = sampleCamera(sp, aspect, journey.tier, pos.current, look.current);
    const pt = pointer.current;
    pt.cx = THREE.MathUtils.damp(pt.cx, pt.x, 3, dt);
    pt.cy = THREE.MathUtils.damp(pt.cy, pt.y, 3, dt);
    if (Math.abs(pt.cx - pt.x) > 1e-3 || Math.abs(pt.cy - pt.y) > 1e-3) { invalidate(); busy = true; }

    const t = state.clock.elapsedTime;
    const amp = reducedDrift || journey.freeze ? 0 : 0.015;
    const breathe = idle.current && !reducedDrift && !journey.freeze ? Math.sin(t * 0.55) * IDLE_LIFE.breathe : 0;
    camera.position.set(
      pos.current.x + drift(t * 0.9, 1) * amp + pt.cx * 0.05,
      pos.current.y + drift(t * 0.9, 7) * amp - pt.cy * 0.035 + breathe * 0.4,
      pos.current.z + breathe,
    );
    camera.lookAt(look.current.x + drift(t * 0.7, 3) * amp * 0.5, look.current.y, look.current.z);
    // Framing offset: when scene copy is on screen and the viewport is not wide
    // enough for text beside a centred subject, slide the subject aside
    // (right on near-square screens, up on portrait ones) by shifting the view
    // window. The camera path itself is unchanged.
    const want = copyWeight(p);
    frame.current = snapping ? want : THREE.MathUtils.damp(frame.current, want, 4, dt);
    if (Math.abs(frame.current - want) > 1e-3) { invalidate(); busy = true; }
    const W = size.width;
    const H = size.height;
    let dx = 0;
    let dy = 0;
    let zoom = 1;
    if (aspect < 0.9) {
      // Short phones: the bottom copy takes a bigger share of the height, so pull back and lift more.
      const short = THREE.MathUtils.clamp((780 - H) / 160, 0, 1);
      dy = (0.15 + 0.012 * short) * frame.current; // content moves up
      zoom = 1 - (0.14 + 0.2 * short) * frame.current;
    } else if (aspect <= 1.5) {
      dx = -0.16 * frame.current; // content moves right
    }
    // Lens breathing: the field of view opens slightly with scroll speed.
    const speed = journey.freeze ? 0 : Math.min(1, Math.abs(journey.velocity) / 60);
    breath.current = THREE.MathUtils.damp(breath.current, speed, 3.5, dt);
    journey.velocity = THREE.MathUtils.damp(journey.velocity, 0, 6, dt);
    if (breath.current > 1e-3) { invalidate(); busy = true; }
    const newFov = fov / zoom + 1.6 * breath.current;
    if (dx !== 0 || dy !== 0) camera.setViewOffset(W, H, dx * W, dy * H, W, H);
    else if (camera.view?.enabled) camera.clearViewOffset();
    if (Math.abs(camera.fov - newFov) > 1e-3 || dx !== 0 || dy !== 0) {
      camera.fov = newFov;
      camera.updateProjectionMatrix();
    }

    // 3. Notify DOM subscribers (copy, nav, progress bar).
    if (Math.abs(p - lastEmitted.current) > 1e-5) {
      lastEmitted.current = p;
      emit(p);
    }
    firstFrame.current = false;

    // Idle life: keep a low frame rate while the stage is visible and nothing else asks for frames.
    if (!busy && idle.current && journey.quality === "high" && !journey.freeze && !document.hidden && !idleTimer.current && stageOpacity(p) > STAGE_HIDDEN) {
      idleTimer.current = window.setTimeout(() => {
        idleTimer.current = 0;
        journey.lastIdleFrame = performance.now();
        invalidate();
      }, 1000 / IDLE_LIFE.fps);
    }
  }, -2);

  return null;
}
