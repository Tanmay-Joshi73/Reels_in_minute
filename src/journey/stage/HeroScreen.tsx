"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { introTime, journey } from "../store";
import { FILM_TRANSFER_END, FILM_TRANSFER_LAND, FILM_TRANSFER_START, HANDOFF, INTRO, PHONE, SPLIT, splitAt, stageP } from "../timeline";
import { bump, clamp, easeInOutCubic, easeOutCubic, ramp, smooth, windowed } from "../math";
import type { ScreenQuad } from "../screenQuad";
import { createScreenMaterial } from "../screenMaterial";
import { CAPTION_SIZE, drawCaptions, type Fonts } from "../ui/panels";
import type { VideoHandle } from "../video";
import { ANCHORS, blendPose, heroPose, phonePose, PHONE_SCREEN_H, PHONE_SCREEN_Z, previewMobile, type Pose } from "./poses";

const ASPECT = 9 / 16;

/**
 * THE clip. One mesh travels through every scene: studio monitor → editor
 * preview → transformation screen → phone display. Its shader handles the
 * grade, cuts, punch-in, split and light sweep.
 */
export function HeroScreen({ comparisonScreen, video, fonts }: {
  comparisonScreen: RefObject<ScreenQuad | null>;
  video: VideoHandle | null;
  fonts: Fonts;
}) {
  const group = useRef<THREE.Group>(null);
  const bezel = useRef<THREE.Mesh>(null);
  const captionMesh = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const recMesh = useRef<THREE.Mesh>(null);
  const ringMesh = useRef<THREE.Mesh>(null);
  const spillMesh = useRef<THREE.Mesh>(null);

  const material = useMemo(() => createScreenMaterial(video?.texture ?? new THREE.Texture()), [video]);
  const bezelMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#121217", metalness: 0.6, roughness: 0.32, clearcoat: 0.6 }),
    [],
  );

  const captions = useMemo(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = CAPTION_SIZE;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
    return { canvas, ctx: canvas.getContext("2d")!, tex, mat, last: -1 };
  }, []);

  const glowMat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,236,214,0.55)");
    grd.addColorStop(1, "rgba(255,236,214,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  }, []);

  // Scene 01: REC dot and running timecode burned over the studio monitor.
  const rec = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 80;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, opacity: 0 });
    return { canvas, ctx: canvas.getContext("2d")!, tex, mat, last: "" };
  }, []);

  // Scene 03 payoff: a soft ring pulse that leaves the screen as the sweep completes.
  const ringMat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 70, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,140,70,0)");
    grd.addColorStop(0.55, "rgba(255,170,110,0.85)");
    grd.addColorStop(0.7, "rgba(255,140,70,0.25)");
    grd.addColorStop(1, "rgba(255,120,60,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
  }, []);

  // Scene 01: light spilling from the monitor onto the floor, tinted with the clip's average colour.
  const spill = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,255,255,0.75)");
    grd.addColorStop(0.4, "rgba(255,255,255,0.28)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
    const probe = document.createElement("canvas");
    probe.width = 6;
    probe.height = 10;
    return { mat, probe, pctx: probe.getContext("2d", { willReadFrequently: true })!, color: new THREE.Color("#b58cc8"), target: new THREE.Color("#b58cc8"), lastSample: -1 };
  }, []);

  const shadowMat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,0.75)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }, []);

  useEffect(() => {
    if (video) {
      material.uniforms.uTex.value = video.texture;
      video.ready.then(() => {
        material.uniforms.uHasTex.value = 1;
        journey.invalidate();
      });
    }
  }, [video, material]);

  useEffect(
    () => () => {
      material.dispose();
      bezelMat.dispose();
      captions.tex.dispose();
      captions.mat.dispose();
      glowMat.map?.dispose();
      glowMat.dispose();
      shadowMat.map?.dispose();
      shadowMat.dispose();
      rec.tex.dispose();
      rec.mat.dispose();
      ringMat.map?.dispose();
      ringMat.dispose();
      spill.mat.map?.dispose();
      spill.mat.dispose();
    },
    [material, bezelMat, captions, glowMat, shadowMat, rec, ringMat, spill],
  );

  const tmp = useMemo(
    () => ({
      pose: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), h: 1 } as Pose,
      phone: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), h: PHONE_SCREEN_H } as Pose,
      tilt: new THREE.Quaternion(),
      off: new THREE.Vector3(),
      projected: new THREE.Vector3(),
    }),
    [],
  );

  useFrame((state) => {
    const p = stageP(journey.current);
    const t = state.clock.elapsedTime;
    const g = group.current;
    if (!g) return;
    g.visible = journey.current >= 0.165;
    if (!g.visible) return;
    const mobile = journey.tier === "mobile";
    const preview = mobile ? previewMobile : ANCHORS.preview;

    // ── Pose along the journey ──
    phonePose(p, t, tmp.phone.pos, tmp.phone.quat);
    tmp.off.set(0, 0, PHONE_SCREEN_Z).applyQuaternion(tmp.phone.quat);
    tmp.phone.pos.add(tmp.off);

    const pose = tmp.pose;
    if (p < 0.425) {
      // 01 → 02: the clip lifts off the studio monitor and glides into the editor's
      // preview monitor along a soft arc (a slight swing as it is carried), while
      // the studio dissolves and the edit room builds around it.
      const k = easeInOutCubic(ramp(p, HANDOFF.travel[0], HANDOFF.travel[1]));
      blendPose(ANCHORS.studio, preview, k, pose);
      const arc = Math.sin(Math.PI * k);
      pose.pos.y += 0.22 * arc;
      pose.pos.z += 0.12 * arc;
      if (arc > 0.0001) {
        tmp.tilt.setFromEuler(new THREE.Euler(0.04 * arc, -0.18 * arc, 0.02 * arc));
        pose.quat.multiply(tmp.tilt);
      }
    } else if (p < 0.47) blendPose(preview, ANCHORS.transform, smooth(p, 0.425, 0.47), pose);
    else if (p < SPLIT.toPhone[0]) blendPose(ANCHORS.transform, ANCHORS.transform, 0, pose);
    // Ease-out: the clip drops to phone size quickly once it is a phone, so the
    // phone is never cropped by the frame, then glides into its pose.
    else blendPose(ANCHORS.transform, tmp.phone, easeOutCubic(ramp(p, SPLIT.toPhone[0], SPLIT.toPhone[1])), pose);

    // 03: a slight 3D tilt that follows the divider.
    const tiltW = windowed(p, 0.47, 0.625, 0.02, 0.02);
    if (tiltW > 0) {
      const sNow = material.uniforms.uSplit.value as number;
      tmp.tilt.setFromEuler(new THREE.Euler(-0.03 * tiltW, (sNow - 0.5) * 0.2 * tiltW, 0));
      pose.quat.multiply(tmp.tilt);
    }

    // 05: the phone sinks back and fades so the canvas is only a dim backdrop.
    const exit = smooth(p, PHONE.exit[0], PHONE.exit[1]);
    pose.pos.y -= 0.35 * exit;
    pose.pos.z -= 0.8 * exit;

    // Signature payoff: a scale pulse as the light sweeps, before the morph.
    const payoff = bump(p, SPLIT.payoff[0], SPLIT.payoff[1]);
    const h = pose.h * (1 + 0.05 * payoff);
    g.position.copy(pose.pos);
    g.quaternion.copy(pose.quat);
    g.scale.setScalar(h);
    g.visible = exit < 0.999;
    heroPose.pos.copy(pose.pos);
    heroPose.quat.copy(pose.quat);
    heroPose.h = h;

    if (journey.current >= FILM_TRANSFER_START - 0.004 && journey.current <= FILM_TRANSFER_END) {
      g.updateWorldMatrix(true, false);
      state.camera.updateMatrixWorld();
      const box = state.gl.domElement.getBoundingClientRect();
      const quad = comparisonScreen.current ?? ([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] satisfies ScreenQuad);
      for (let i = 0; i < 4; i++) {
        const localX = i === 0 || i === 3 ? -ASPECT / 2 : ASPECT / 2;
        const localY = i < 2 ? 0.5 : -0.5;
        const point = tmp.projected.set(localX, localY, 0).applyMatrix4(g.matrixWorld).project(state.camera);
        quad[i].x = box.left + (point.x + 1) * box.width / 2;
        quad[i].y = box.top + (1 - point.y) * box.height / 2;
      }
      comparisonScreen.current = quad;
    }

    // ── Shader uniforms ──
    const u = material.uniforms;
    const bypass = smooth(p, 0.425, 0.45);
    u.uGrade.value = smooth(p, 0.385, 0.425) * (1 - bypass);
    const cut = smooth(p, 0.276, 0.279) * (1 - smooth(p, 0.294, 0.297));
    const landing = windowed(journey.current, 0.42, FILM_TRANSFER_END, 0.009, 0.016);
    u.uBroll.value = Math.max(cut, landing);
    u.uZoom.value = 1 + 0.22 * smooth(p, 0.298, 0.304) * (1 - bypass);

    const scrollSplit = splitAt(p);
    const override = journey.splitOverride ?? scrollSplit;
    const inSplit = p > 0.46 && p < 0.62;
    u.uSplit.value = inSplit ? THREE.MathUtils.lerp(scrollSplit, override, journey.splitWeight) : p < 0.5 ? 1 : 0;
    u.uDivider.value = windowed(p, SPLIT.appear[0], 0.612, SPLIT.appear[1] - SPLIT.appear[0], 0.012);
    u.uReveal.value = smooth(p, SPLIT.appear[0], SPLIT.appear[1]);
    // The raw side looks like an untouched phone clip only while the two are compared.
    u.uRough.value = smooth(journey.current, FILM_TRANSFER_LAND, FILM_TRANSFER_END) * smooth(p, 0.445, 0.47) * (1 - smooth(p, 0.62, 0.645));
    u.uTime.value = journey.freeze ? 0 : t;
    u.uSweep.value = p > SPLIT.streak[0] && p < SPLIT.streak[1] ? -0.08 + 1.2 * easeInOutCubic(ramp(p, SPLIT.streak[0], SPLIT.streak[1])) : -1;

    // Scene 01: the monitor powers on (dark → brief flicker → full) during the opening.
    const it = introTime();
    const pk = ramp(it, INTRO.screen[0], INTRO.screen[1]);
    const power = pk >= 1 ? 1 : (0.03 + 0.97 * easeOutCubic(pk)) * (1 - 0.35 * Math.max(0, Math.sin(pk * 31)) * (1 - pk));
    u.uBright.value = THREE.MathUtils.lerp(power, 1, smooth(p, 0.02, 0.06));

    // Ring pulse after the streak.
    if (ringMesh.current) {
      const r = ramp(p, SPLIT.ring[0], SPLIT.ring[1]);
      const on = r > 0 && r < 1;
      ringMesh.current.visible = on;
      if (on) {
        ringMesh.current.scale.set(ASPECT * (1.05 + 0.9 * easeOutCubic(r)) * 1.25, 1.05 + 0.9 * easeOutCubic(r), 1);
        ringMat.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, r * 1.6)) * (1 - r);
      }
    }
    u.uRadius.value = THREE.MathUtils.lerp(
      0.004,
      0.02,
      smooth(p, HANDOFF.monitorIn[0], HANDOFF.monitorIn[1]) * (1 - smooth(p, PHONE.form[0], PHONE.form[1])),
    ); // square edges on the phone: its display continues above and below the clip // square edges: the phone display continues above and below the clip
    u.uOpacity.value = 1 - exit;

    // ── Bezel: monitor frame until the phone takes over ──
    // Monitor frame only while the clip is in the edit room and on the comparison screen;
    // in scenes 01 and 04 the clip is on the phone.
    const bezelO = smooth(p, HANDOFF.monitorIn[0], HANDOFF.monitorIn[1]) * (1 - smooth(p, PHONE.form[0], PHONE.form[1]));
    if (bezel.current) bezel.current.visible = bezelO > 0.001;
    fadeOne(bezelMat, bezelO);

    // ── Back glow (practical light feel) in scenes 01 and 03 ──
    if (glow.current) {
      const o = 0.75 * power * (1 - smooth(p, HANDOFF.studioOut[0], HANDOFF.studioOut[1])) + 0.35 * windowed(p, HANDOFF.roomIn[0], 0.44, 0.04, 0.03) + 0.55 * windowed(p, 0.46, 0.66, 0.03, 0.04);
      glowMat.opacity = o;
      glow.current.visible = o > 0.002;
    }

    // ── Fake contact shadow on the floor under the screen ──
    if (shadow.current) {
      const bottom = pose.pos.y - h / 2;
      shadow.current.position.set(pose.pos.x, 0.005, pose.pos.z + 0.1);
      shadow.current.scale.set(h * 0.9, h * 0.32, 1);
      shadowMat.opacity = clamp(0.85 - bottom * 0.45, 0, 0.8) * (1 - exit);
    }

    // ── Captions overlay (scene 02 caption beat) ──
    const capO = windowed(p, 0.335, 0.45, 0.004, 0.02);
    if (captionMesh.current) captionMesh.current.visible = capO > 0.001;
    if (capO > 0.001) {
      captions.mat.opacity = capO;
      const key = Math.round(p * 4000);
      if (key !== captions.last) {
        captions.last = key;
        drawCaptions(captions.ctx, p, fonts);
        captions.tex.needsUpdate = true;
      }
    }

    // ── Scene 01: REC + timecode ──
    const recO = smooth(it, INTRO.screen[0] + 0.25, INTRO.screen[1] + 0.2) * (1 - smooth(p, 0.06, 0.09));
    if (recMesh.current) recMesh.current.visible = recO > 0.002;
    if (recO > 0.002) {
      rec.mat.opacity = recO;
      const vt = video?.el.currentTime ?? 0;
      const frames = Math.floor(vt * 24);
      const blink = journey.freeze || Math.floor(t * 1.4) % 2 === 0;
      const key = `${frames}-${blink}`;
      if (key !== rec.last) {
        rec.last = key;
        drawRec(rec.ctx, frames, blink, fonts);
        rec.tex.needsUpdate = true;
      }
    }

    // ── Scene 01: floor spill tinted with the clip's average colour ──
    const spillO = power * (1 - smooth(p, HANDOFF.studioOut[0], HANDOFF.studioOut[1]));
    if (spillMesh.current) {
      spillMesh.current.visible = spillO > 0.002;
      if (spillO > 0.002) {
        if (video && video.el.readyState >= 2 && t - spill.lastSample > 0.25) {
          spill.lastSample = t;
          const vw = video.el.videoWidth / 3;
          if (vw > 0) {
            spill.pctx.drawImage(video.el, 0, 0, vw, video.el.videoHeight, 0, 0, 6, 10);
            const d = spill.pctx.getImageData(0, 0, 6, 10).data;
            let r = 0, gg = 0, b = 0;
            for (let i = 0; i < d.length; i += 4) {
              r += d[i];
              gg += d[i + 1];
              b += d[i + 2];
            }
            const n = d.length / 4;
            spill.target.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
            // Normalise brightness so dark frames still cast a visible tint.
            const m = Math.max(spill.target.r, spill.target.g, spill.target.b, 0.001);
            spill.target.multiplyScalar(0.85 / m);
          }
        }
        spill.color.lerp(spill.target, 0.08);
        spill.mat.color.copy(spill.color);
        spill.mat.opacity = 0.55 * spillO;
        spillMesh.current.position.set(pose.pos.x, 0.01, pose.pos.z + 1.35);
        spillMesh.current.scale.set(pose.h * 1.5, pose.h * 0.95, 1);
      }
    }
  });

  // ── Scene 03: drag to scrub the divider ──
  const dragPlane = useRef(false);
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const p = stageP(journey.current);
    if (p < 0.48 || p > 0.6 || !e.uv) return;
    e.stopPropagation();
    dragPlane.current = true;
    journey.dragging = true;
    journey.splitOverride = e.uv.x;
    journey.splitWeight = 1;
    journey.lenis?.stop();
    (e.target as Element | null)?.setPointerCapture?.(e.pointerId);
    document.body.style.cursor = "ew-resize";
    journey.invalidate();
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const p = stageP(journey.current);
    const hover = p > 0.48 && p < 0.6;
    if (!journey.dragging) {
      document.body.style.cursor = hover ? "ew-resize" : "";
      return;
    }
    if (e.uv) {
      journey.splitOverride = clamp(e.uv.x);
      journey.invalidate();
    }
  };
  const onUp = () => {
    if (!journey.dragging) return;
    journey.dragging = false;
    dragPlane.current = false;
    journey.lenis?.start();
    document.body.style.cursor = "";
  };
  useEffect(() => {
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  });

  return (
    <>
      <group ref={group}>
        <mesh material={material} renderOrder={1} onPointerDown={onDown} onPointerMove={onMove} onPointerOut={() => !journey.dragging && (document.body.style.cursor = "")}>
          <planeGeometry args={[ASPECT, 1]} />
        </mesh>
        <RoundedBox ref={bezel} args={[ASPECT + 0.045, 1.045, 0.03]} radius={0.024} smoothness={4} position={[0, 0, -0.017]} material={bezelMat} />
        <mesh ref={captionMesh} material={captions.mat} position={[0, -0.24, 0.003]} renderOrder={2}>
          <planeGeometry args={[ASPECT * 0.98, (ASPECT * 0.98 * CAPTION_SIZE[1]) / CAPTION_SIZE[0]]} />
        </mesh>
        <mesh ref={recMesh} material={rec.mat} position={[0, 0.44, 0.004]} renderOrder={2} visible={false}>
          <planeGeometry args={[ASPECT * 0.9, (ASPECT * 0.9 * 80) / 640]} />
        </mesh>
        <mesh ref={ringMesh} material={ringMat} position={[0, 0, -0.02]} renderOrder={0} visible={false}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <mesh ref={glow} material={glowMat} position={[0, 0, -0.08]} scale={[2.2, 1.6, 1]} renderOrder={0}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      </group>
      <mesh ref={spillMesh} material={spill.mat} rotation-x={-Math.PI / 2} renderOrder={1} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh ref={shadow} material={shadowMat} rotation-x={-Math.PI / 2} renderOrder={0}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </>
  );
}

function drawRec(g: CanvasRenderingContext2D, frames: number, blink: boolean, f: Fonts) {
  const w = g.canvas.width;
  const h = g.canvas.height;
  g.clearRect(0, 0, w, h);
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = 6;
  g.fillStyle = blink ? "#ff3b30" : "rgba(255,59,48,0.25)";
  g.beginPath();
  g.arc(32, h / 2, 16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.font = `700 40px ${f.mono}, ui-monospace, monospace`;
  g.textBaseline = "middle";
  g.fillText("REC", 62, h / 2 + 2);
  const ff = frames % 24;
  const ss = Math.floor(frames / 24);
  const tc = `00:00:${String(ss).padStart(2, "0")}:${String(ff).padStart(2, "0")}`;
  g.textAlign = "right";
  g.fillText(tc, w - 14, h / 2 + 2);
  g.textAlign = "left";
}

function fadeOne(m: THREE.Material, o: number) {
  const tr = o < 0.999;
  if (m.transparent !== tr) {
    m.transparent = tr;
    m.needsUpdate = true;
  }
  m.opacity = o;
}
