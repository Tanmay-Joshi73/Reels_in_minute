"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { introTime, journey } from "../store";
import { HANDOFF, INTRO, PHONE, stageP } from "../timeline";
import { lerp, smooth } from "../math";
import type { Fonts } from "../ui/panels";
import { heroPose, PHONE_SCREEN_H, PHONE_SCREEN_Z } from "./poses";
import { fadeMaterials } from "./Studio";

/*
 * A generic modern phone (no brand details), built around the travelling clip.
 *
 * The clip is 9:16 but a modern phone display is about 9:19.5, so, like a real
 * reels app, the video fills the display width and the display continues above
 * (status bar, dynamic island) and below (app navigation, home indicator).
 */
const VW = PHONE_SCREEN_H * (9 / 16); // video width = display width
const DH = VW * (19.5 / 9); // display height
const TOP = (DH - PHONE_SCREEN_H) * 0.36; // status-bar band
const BOTTOM = DH - PHONE_SCREEN_H - TOP; // nav-bar band
const Y_OFF = (BOTTOM - TOP) / 2; // the clip sits this far above the display centre
const EDGE = 0.036; // rounded metal side profile (bevel), seen as a thin bright rim from the front
const BLACK = VW * 0.03; // thin black glass border around the display
const BEZEL = BLACK + EDGE;
const BODY_W = VW + BEZEL * 2;
const BODY_H = DH + BEZEL * 2;
const DEPTH = 0.13; // front face at +DEPTH/2, just behind the clip (PHONE_SCREEN_Z)
const R = BODY_W * 0.16; // outline corner radius

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Extruded rounded slab, centred on z = 0, with a soft rounded edge profile. */
function slab(w: number, h: number, r: number, depth: number, edge: number) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - edge * 2, h - edge * 2, Math.max(0.001, r - edge)), {
    depth: Math.max(0.001, depth - edge * 2),
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 8,
    curveSegments: 24,
  });
  g.translate(0, 0, -(depth - edge * 2) / 2);
  g.computeVertexNormals();
  return g;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const PX = 720 / VW; // canvas pixels per world unit for the screen UI

function drawStatusBar(g: CanvasRenderingContext2D, w: number, h: number, f: Fonts) {
  g.clearRect(0, 0, w, h);
  const cy = h * 0.52;
  g.fillStyle = "#fff";
  g.font = `600 ${Math.round(h * 0.3)}px ${f.sans}, system-ui, sans-serif`;
  g.textBaseline = "middle";
  g.fillText("9:41", w * 0.1, cy);
  // Dynamic island with a faint front-camera glint.
  const iw = w * 0.3;
  const ih = h * 0.36;
  g.fillStyle = "#010102";
  g.beginPath();
  g.roundRect(w / 2 - iw / 2, cy - ih / 2, iw, ih, ih / 2);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.07)";
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = "#121624";
  g.beginPath();
  g.arc(w / 2 + iw * 0.3, cy, ih * 0.22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(120,140,255,0.4)";
  g.beginPath();
  g.arc(w / 2 + iw * 0.3 - ih * 0.06, cy - ih * 0.06, ih * 0.06, 0, Math.PI * 2);
  g.fill();
  // Signal bars, wifi, battery.
  g.fillStyle = "#fff";
  const bx = w * 0.66;
  for (let i = 0; i < 4; i++) {
    const bh = h * (0.08 + i * 0.045);
    g.beginPath();
    g.roundRect(bx + i * h * 0.075, cy + h * 0.1 - bh, h * 0.05, bh, 2);
    g.fill();
  }
  const wx = w * 0.775;
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineWidth = h * 0.035;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(wx, cy + h * 0.11, h * (0.04 + i * 0.06), -Math.PI * 0.75, -Math.PI * 0.25);
    g.stroke();
  }
  const bw = h * 0.42;
  const bhh = h * 0.2;
  const bxx = w * 0.84;
  g.lineWidth = h * 0.022;
  g.strokeStyle = "rgba(255,255,255,0.5)";
  g.beginPath();
  g.roundRect(bxx, cy - bhh / 2, bw, bhh, bhh * 0.3);
  g.stroke();
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(bxx + h * 0.03, cy - bhh / 2 + h * 0.03, (bw - h * 0.06) * 0.8, bhh - h * 0.06, bhh * 0.2);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.fillRect(bxx + bw + h * 0.02, cy - bhh * 0.2, h * 0.025, bhh * 0.4);
}

function drawNavBar(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,0.1)";
  g.fillRect(0, 0, w, 2);
  const cy = h * 0.34;
  const s = h * 0.17; // icon size
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.lineWidth = s * 0.13;
  g.lineJoin = "round";
  g.lineCap = "round";
  const xs = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => k * w);
  // home
  g.beginPath();
  g.moveTo(xs[0] - s / 2, cy - s * 0.05);
  g.lineTo(xs[0], cy - s / 2);
  g.lineTo(xs[0] + s / 2, cy - s * 0.05);
  g.lineTo(xs[0] + s / 2, cy + s / 2);
  g.lineTo(xs[0] - s / 2, cy + s / 2);
  g.closePath();
  g.stroke();
  // search
  g.beginPath();
  g.arc(xs[1] - s * 0.08, cy - s * 0.08, s * 0.36, 0, Math.PI * 2);
  g.moveTo(xs[1] + s * 0.2, cy + s * 0.2);
  g.lineTo(xs[1] + s * 0.5, cy + s * 0.5);
  g.stroke();
  // create
  g.beginPath();
  g.roundRect(xs[2] - s / 2, cy - s / 2, s, s, s * 0.26);
  g.moveTo(xs[2], cy - s * 0.25);
  g.lineTo(xs[2], cy + s * 0.25);
  g.moveTo(xs[2] - s * 0.25, cy);
  g.lineTo(xs[2] + s * 0.25, cy);
  g.stroke();
  // reels (active: filled)
  g.beginPath();
  g.roundRect(xs[3] - s / 2, cy - s / 2, s, s, s * 0.26);
  g.fill();
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(xs[3] - s * 0.14, cy - s * 0.2);
  g.lineTo(xs[3] + s * 0.22, cy);
  g.lineTo(xs[3] - s * 0.14, cy + s * 0.2);
  g.closePath();
  g.fill();
  g.globalCompositeOperation = "source-over";
  // profile
  g.beginPath();
  g.arc(xs[4], cy, s * 0.5, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(xs[4], cy - s * 0.1, s * 0.17, 0, Math.PI * 2);
  g.fill();
  // home indicator
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.beginPath();
  g.roundRect(w * 0.33, h * 0.78, w * 0.34, h * 0.045, h * 0.03);
  g.fill();
}

/** Scene 01: the phone is filming. Camera-app controls under the frame. */
function drawCameraBar(g: CanvasRenderingContext2D, w: number, h: number, f: Fonts) {
  g.clearRect(0, 0, w, h);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `600 ${Math.round(h * 0.11)}px ${f.sans}, system-ui, sans-serif`;
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.fillText("PHOTO", w * 0.32, h * 0.17);
  g.fillText("PORTRAIT", w * 0.7, h * 0.17);
  g.fillStyle = "#ffb020";
  g.fillText("VIDEO", w * 0.5, h * 0.17);
  const cy = h * 0.52;
  const r = h * 0.2;
  // record button: white ring, red rounded square (recording)
  g.strokeStyle = "#fff";
  g.lineWidth = h * 0.035;
  g.beginPath();
  g.arc(w / 2, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#ff3b30";
  g.beginPath();
  g.roundRect(w / 2 - r * 0.42, cy - r * 0.42, r * 0.84, r * 0.84, r * 0.16);
  g.fill();
  // last-shot thumbnail and flip-camera button
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.beginPath();
  g.roundRect(w * 0.16 - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1, r * 0.2);
  g.fill();
  g.beginPath();
  g.arc(w * 0.84, cy, r * 0.6, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#fff";
  g.lineWidth = h * 0.02;
  g.beginPath();
  g.arc(w * 0.84, cy, r * 0.3, 0.3, Math.PI * 1.1);
  g.stroke();
  g.beginPath();
  g.arc(w * 0.84, cy, r * 0.3, Math.PI + 0.3, Math.PI * 2.1);
  g.stroke();
  // home indicator
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.beginPath();
  g.roundRect(w * 0.33, h * 0.86, w * 0.34, h * 0.035, h * 0.02);
  g.fill();
}

function drawVideoUI(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h);
  // Bottom scrim so the UI reads on any footage.
  const grd = g.createLinearGradient(0, h * 0.72, 0, h);
  grd.addColorStop(0, "rgba(0,0,0,0)");
  grd.addColorStop(1, "rgba(0,0,0,0.45)");
  g.fillStyle = grd;
  g.fillRect(0, h * 0.72, w, h * 0.28);
  g.save();
  g.shadowColor = "rgba(0,0,0,0.5)";
  g.shadowBlur = 8;
  g.strokeStyle = "#fff";
  g.lineJoin = "round";
  g.lineCap = "round";
  const x = w * 0.9;
  const s = w * 0.075;
  g.lineWidth = s * 0.12;
  // heart (liked)
  let y = h * 0.6;
  g.fillStyle = "#ff3b5c";
  g.beginPath();
  g.moveTo(x, y + s * 0.45);
  g.bezierCurveTo(x - s * 0.9, y - s * 0.1, x - s * 0.45, y - s * 0.75, x, y - s * 0.25);
  g.bezierCurveTo(x + s * 0.45, y - s * 0.75, x + s * 0.9, y - s * 0.1, x, y + s * 0.45);
  g.fill();
  // comment bubble
  y = h * 0.69;
  g.beginPath();
  g.ellipse(x, y, s * 0.46, s * 0.42, 0, Math.PI * 0.62, Math.PI * 2.5);
  g.lineTo(x - s * 0.48, y + s * 0.44);
  g.closePath();
  g.stroke();
  // share (paper plane)
  y = h * 0.78;
  g.beginPath();
  g.moveTo(x - s * 0.5, y - s * 0.4);
  g.lineTo(x + s * 0.5, y - s * 0.4);
  g.lineTo(x, y + s * 0.45);
  g.lineTo(x - s * 0.08, y - s * 0.05);
  g.closePath();
  g.moveTo(x - s * 0.08, y - s * 0.05);
  g.lineTo(x + s * 0.5, y - s * 0.4);
  g.stroke();
  // more
  y = h * 0.86;
  g.fillStyle = "#fff";
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.arc(x + i * s * 0.32, y, s * 0.075, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Playback progress.
  g.fillStyle = "rgba(255,255,255,0.28)";
  g.fillRect(0, h - 6, w, 6);
  g.fillStyle = "#fff";
  g.fillRect(0, h - 6, w * 0.42, 6);
}

/** Diagonal glass sheen for the display. */
function drawSheen(g: CanvasRenderingContext2D, w: number, h: number) {
  const grd = g.createLinearGradient(0, 0, w, h * 0.55);
  grd.addColorStop(0, "rgba(255,255,255,0)");
  grd.addColorStop(0.32, "rgba(255,255,255,0)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.47, "rgba(255,255,255,0.15)");
  grd.addColorStop(0.6, "rgba(255,255,255,0)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
}

export function Phone({ fonts }: { fonts: Fonts }) {
  const group = useRef<THREE.Group>(null);

  const geo = useMemo(
    () => ({
      body: slab(BODY_W, BODY_H, R, DEPTH, EDGE),
      // ShapeGeometry UVs are in shape units; textures on it are remapped with repeat/offset.
      display: new THREE.ShapeGeometry(roundedRect(VW, DH, R - BEZEL), 24),
      // Front glass runs edge to edge (black border around the display), then the metal curves away.
      front: new THREE.ShapeGeometry(roundedRect(BODY_W - EDGE * 2, BODY_H - EDGE * 2, R - EDGE), 32),
      back: new THREE.ShapeGeometry(roundedRect(BODY_W - EDGE * 2 - 0.01, BODY_H - EDGE * 2 - 0.01, R - EDGE - 0.005), 24),
      plateau: slab(BODY_W * 0.44, BODY_W * 0.44, BODY_W * 0.11, 0.05, 0.016),
      lens: new THREE.CylinderGeometry(1, 1, 1, 40),
      ring: new THREE.TorusGeometry(1, 0.12, 12, 48),
    }),
    [],
  );

  const mats = useMemo(() => {
    const ui = (t: THREE.Texture) => new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false, opacity: 0 });
    const sheenTex = canvasTex(256, 512, drawSheen);
    sheenTex.repeat.set(1 / (BODY_W - EDGE * 2), 1 / (BODY_H - EDGE * 2));
    sheenTex.offset.set(0.5, 0.5);
    return {
      // Natural titanium: bright, slightly warm, satin. The rounded sides catch the studio lights.
      frame: new THREE.MeshPhysicalMaterial({
        color: "#b9b2aa",
        metalness: 1,
        roughness: 0.24,
        clearcoat: 0.5,
        clearcoatRoughness: 0.15,
        envMapIntensity: 2.2,
      }),
      backGlass: new THREE.MeshPhysicalMaterial({ color: "#2a2b31", metalness: 0.1, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.35 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#020203", metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 }),
      lensGlass: new THREE.MeshPhysicalMaterial({ color: "#05060b", metalness: 0.2, roughness: 0.05, clearcoat: 1 }),
      dark: new THREE.MeshStandardMaterial({ color: "#121216", metalness: 0.4, roughness: 0.5 }),
      button: new THREE.MeshPhysicalMaterial({ color: "#a8a199", metalness: 1, roughness: 0.28, envMapIntensity: 2 }),
      status: ui(canvasTex(720, Math.round(TOP * PX), (g, w, h) => drawStatusBar(g, w, h, fonts))),
      nav: ui(canvasTex(720, Math.round(BOTTOM * PX), drawNavBar)),
      camera: ui(canvasTex(720, Math.round(BOTTOM * PX), (g, w, h) => drawCameraBar(g, w, h, fonts))),
      overlay: ui(canvasTex(720, 1280, drawVideoUI)),
      sheen: new THREE.MeshBasicMaterial({
        map: sheenTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: 0,
      }),
    };
  }, [fonts]);

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => {
        (m as THREE.MeshBasicMaterial).map?.dispose();
        m.dispose();
      });
    },
    [geo, mats],
  );

  // Soft warm pool of light on the floor under the phone (scene 04).
  const pool = useRef<THREE.Mesh>(null);
  const poolMat = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,170,110,0.55)");
    grd.addColorStop(0.45, "rgba(255,120,60,0.16)");
    grd.addColorStop(1, "rgba(255,120,60,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    return new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      opacity: 0,
    });
  }, []);
  useEffect(
    () => () => {
      poolMat.map?.dispose();
      poolMat.dispose();
    },
    [poolMat],
  );

  const off = useMemo(() => new THREE.Vector3(), []);
  const euler = useMemo(() => new THREE.Euler(), []);

  useFrame(() => {
    const p = stageP(journey.current);
    const g = group.current;
    if (!g) return;
    if (journey.current < 0.165) {
      g.visible = false;
      if (pool.current) pool.current.visible = false;
      return;
    }
    // Scene 01: the clip is being filmed on this phone; it fades as the clip lifts off into the edit room.
    const film = 1 - smooth(p, HANDOFF.phoneOut[0], HANDOFF.phoneOut[1]);
    // Scene 04: the finished reel on the same phone.
    const a = Math.max(film, smooth(p, PHONE.appear[0], PHONE.appear[1]));
    g.visible = a > 0.001;
    if (pool.current && !g.visible) pool.current.visible = false;
    if (!g.visible) return;
    // The body is built around the travelling clip, so they always line up.
    const k = heroPose.h / PHONE_SCREEN_H;
    off.set(0, -Y_OFF * k, -PHONE_SCREEN_Z * k).applyQuaternion(heroPose.quat);
    g.position.copy(heroPose.pos).add(off);
    g.quaternion.copy(heroPose.quat);
    g.scale.setScalar(k * lerp(0.985, 1, a));
    const exit = smooth(p, PHONE.exit[0], PHONE.exit[1]);
    const o = a * (1 - exit);
    g.visible = o > 0.001;
    if (pool.current) {
      pool.current.visible = o > 0.001;
      pool.current.position.set(heroPose.pos.x, 0.008, heroPose.pos.z + 0.2);
      poolMat.opacity = 0.9 * o;
    }
    fadeMaterials([mats.frame, mats.backGlass, mats.glass, mats.lensGlass, mats.dark, mats.button], o);
    // The floor pool belongs to scene 04 only (scene 01 has the monitor spill).
    if (pool.current) poolMat.opacity = 0.9 * a * (1 - exit) * (1 - film);
    // The screen "wakes": status bar and app UI come on once the body has formed.
    const ui = smooth(p, PHONE.form[0], PHONE.form[1]) * (1 - exit); // on together with the body
    const it = introTime();
    const screenOn = smooth(it, INTRO.screen[0], INTRO.screen[1]);
    const cam = film * screenOn;
    mats.status.opacity = Math.max(ui, cam);
    mats.nav.opacity = ui;
    mats.overlay.opacity = ui;
    mats.camera.opacity = cam;
    // Glass sheen slides across the display as the phone turns.
    euler.setFromQuaternion(heroPose.quat, "YXZ");
    mats.sheen.opacity = 0.1 * o;
    mats.sheen.map!.offset.x = 0.5 + euler.y * 0.9;
    // The float animates with time: keep frames coming while the phone is on screen.
    if (!journey.freeze) journey.invalidate();
  });

  const fz = DEPTH / 2; // front face
  const bz = -DEPTH / 2; // back face
  const lensR = BODY_W * 0.075;
  const lensPos: [number, number][] = [
    [-0.095, 0.095],
    [-0.095, -0.095],
    [0.095, 0],
  ].map(([x, y]) => [x * BODY_W, y * BODY_W]);
  // Seen from behind the module sits top-left, i.e. top-right in front coordinates.
  const plateauX = BODY_W / 2 - BODY_W * 0.28;
  const plateauY = BODY_H / 2 - BODY_W * 0.28;
  const sideBtn = (x: number, y: number, h: number) => (
    <RoundedBox args={[0.024, h, DEPTH * 0.42]} radius={0.01} smoothness={3} position={[x, y, 0]} material={mats.button} />
  );

  return (
    <>
      <mesh ref={pool} material={poolMat} rotation-x={-Math.PI / 2} scale={[4.2, 2.6, 1]} visible={false} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={group} visible={false}>
        {/* Metal frame with rounded sides, glass back */}
        <mesh geometry={geo.body} material={mats.frame} />
        <mesh geometry={geo.back} material={mats.backGlass} position={[0, 0, bz - 0.001]} rotation-y={Math.PI} />
        {/* Antenna lines */}
        {[1, -1].map((sy) => (
          <mesh key={sy} position={[0, sy * (BODY_H / 2 - R - 0.06), 0]} material={mats.dark}>
            <boxGeometry args={[BODY_W + 0.004, 0.014, DEPTH * 0.55]} />
          </mesh>
        ))}
        {/* Buttons: power on the right; action and volume on the left */}
        {sideBtn(BODY_W / 2 + 0.006, BODY_H * 0.13, BODY_H * 0.12)}
        {sideBtn(-BODY_W / 2 - 0.006, BODY_H * 0.27, BODY_H * 0.045)}
        {sideBtn(-BODY_W / 2 - 0.006, BODY_H * 0.17, BODY_H * 0.08)}
        {sideBtn(-BODY_W / 2 - 0.006, BODY_H * 0.07, BODY_H * 0.08)}
        {/* Display glass (black where the app shows no content) */}
        <mesh geometry={geo.front} material={mats.glass} position={[0, 0, fz + 0.001]} />
        {/* Status bar and app navigation, above and below the clip */}
        <mesh material={mats.status} position={[0, DH / 2 - TOP / 2, PHONE_SCREEN_Z]} renderOrder={2}>
          <planeGeometry args={[VW * 0.94, TOP]} />
        </mesh>
        <mesh material={mats.nav} position={[0, -DH / 2 + BOTTOM / 2, PHONE_SCREEN_Z]} renderOrder={2}>
          <planeGeometry args={[VW * 0.94, BOTTOM]} />
        </mesh>
        <mesh material={mats.camera} position={[0, -DH / 2 + BOTTOM / 2, PHONE_SCREEN_Z + 0.001]} renderOrder={2}>
          <planeGeometry args={[VW * 0.94, BOTTOM]} />
        </mesh>
        {/* Reels UI over the clip */}
        <mesh material={mats.overlay} position={[0, Y_OFF, PHONE_SCREEN_Z + 0.003]} renderOrder={3}>
          <planeGeometry args={[VW, PHONE_SCREEN_H]} />
        </mesh>
        {/* Glass sheen over the whole display */}
        <mesh geometry={geo.front} material={mats.sheen} position={[0, 0, PHONE_SCREEN_Z + 0.005]} renderOrder={4} />
        {/* Rear camera module */}
        <group position={[plateauX, plateauY, bz - 0.022]} rotation-y={Math.PI}>
          <mesh geometry={geo.plateau} material={mats.backGlass} />
          {lensPos.map(([x, y], i) => (
            <group key={i} position={[x, y, 0.03]}>
              <mesh geometry={geo.ring} material={mats.button} scale={[lensR, lensR, lensR * 1.4]} />
              <mesh geometry={geo.lens} material={mats.lensGlass} rotation-x={Math.PI / 2} scale={[lensR * 0.86, 0.02, lensR * 0.86]} />
            </group>
          ))}
          <mesh position={[0.095 * BODY_W, 0.095 * BODY_W, 0.026]} material={mats.dark}>
            <circleGeometry args={[lensR * 0.32, 24]} />
          </mesh>
        </group>
      </group>
    </>
  );
}
