"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { journey, type Tier } from "../store";
import { BEATS, HANDOFF, stageP } from "../timeline";
import { lerp, smooth } from "../math";
import { drawEffects, drawGrade, drawTimeline, SIDE_SIZE, TIMELINE_SIZE, type Fonts } from "../ui/panels";

type Panel = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  mat: THREE.MeshBasicMaterial;
  draw: (ctx: CanvasRenderingContext2D, p: number, f: Fonts) => void;
  last: number;
};

function makePanel(size: readonly [number, number], draw: Panel["draw"], maxAniso: number): Panel {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = size;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
  return { canvas, ctx: canvas.getContext("2d")!, tex, mat, draw, last: -1 };
}

const TL_W = 5.4;
const TL_H = (TL_W * TIMELINE_SIZE[1]) / TIMELINE_SIZE[0];
const SIDE_W = 1.62;
const SIDE_H = (SIDE_W * SIDE_SIZE[1]) / SIDE_SIZE[0];

/** Floating editing workspace for scene 02. */
export function Workspace({ tier, fonts, maxAniso }: { tier: Tier; fonts: Fonts; maxAniso: number }) {
  const root = useRef<THREE.Group>(null);
  const tl = useRef<THREE.Mesh>(null);
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const showSides = tier !== "mobile";

  const panels = useMemo(
    () => ({
      timeline: makePanel(TIMELINE_SIZE, drawTimeline, maxAniso),
      grade: makePanel(SIDE_SIZE, drawGrade, maxAniso),
      effects: makePanel(SIDE_SIZE, drawEffects, maxAniso),
    }),
    [maxAniso],
  );
  useEffect(
    () => () =>
      Object.values(panels).forEach((pn) => {
        pn.tex.dispose();
        pn.mat.dispose();
      }),
    [panels],
  );

  useFrame(() => {
    const p = stageP(journey.current);
    const r = root.current;
    if (!r) return;
    const on = p > HANDOFF.roomIn[0] && p < 0.52;
    r.visible = on;
    if (!on) return;

    const exit = smooth(p, 0.44, 0.49);
    const dim = 1 - 0.6 * smooth(p, 0.432, 0.452); // render complete: panels dim

    // The edit room builds around the arriving clip: the timeline desk rises
    // into place, then the lanes start drawing.
    const tIn = smooth(p, HANDOFF.roomIn[0], HANDOFF.roomIn[1]);
    if (tl.current) {
      tl.current.position.y = lerp(0.35, 0.78, tIn) - exit * 0.4;
      tl.current.position.z = 0.55;
    }
    panels.timeline.mat.opacity = tIn * dim * (1 - exit);

    // Side panels slide in from the sides.
    const sIn = smooth(p, 0.25, 0.29);
    const gradeFocus = smooth(p, BEATS.grade[0] - 0.015, BEATS.grade[0]);
    if (left.current) left.current.position.x = lerp(-3.1, -2.15, sIn) - exit * 0.6;
    if (right.current) right.current.position.x = lerp(3.1, 2.15, sIn) + exit * 0.6;
    panels.grade.mat.opacity = sIn * (0.9 + 0.1 * gradeFocus) * dim * (1 - exit);
    panels.effects.mat.opacity = sIn * dim * (1 - exit);

    // Redraw only when progress changed meaningfully.
    const key = Math.round(p * 5000);
    for (const pn of Object.values(panels)) {
      if (pn.mat.opacity <= 0.001) continue;
      if (pn.last === key) continue;
      if (!showSides && pn !== panels.timeline) continue;
      pn.last = key;
      pn.draw(pn.ctx, p, fonts);
      pn.tex.needsUpdate = true;
    }
  });

  const tlScale = tier === "mobile" ? 0.62 : tier === "tablet" ? 0.85 : 1;

  return (
    <group ref={root} visible={false}>
      <mesh ref={tl} material={panels.timeline.mat} rotation-x={-0.42} scale={tlScale} position={[0, 0.78, 0.55]} renderOrder={3}>
        <planeGeometry args={[TL_W, TL_H]} />
      </mesh>
      {showSides ? (
        <>
          <mesh ref={left} material={panels.grade.mat} position={[-2.15, 2.35, 0]} rotation-y={0.36} renderOrder={3}>
            <planeGeometry args={[SIDE_W, SIDE_H]} />
          </mesh>
          <mesh ref={right} material={panels.effects.mat} position={[2.15, 2.35, 0]} rotation-y={-0.36} renderOrder={3}>
            <planeGeometry args={[SIDE_W, SIDE_H]} />
          </mesh>
        </>
      ) : null}
    </group>
  );
}
