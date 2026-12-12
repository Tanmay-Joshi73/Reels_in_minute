/**
 * The girder tunnel that lines the binary black hole.
 *
 * Repeating modules along the depth axis, each a square frame of solid beams (two rings
 * joined by radial struts) with depth girders to the next module, braces, panels,
 * greebles and glowing cubes. Every piece is one instance of a unit box, anchored in
 * tunnel coordinates rather than world space:
 *   (s, r, u) = (position around the frame 0–1, radial offset from the frame, depth in modules)
 * The vertex shader turns anchors into world positions, so the module twist, the
 * compression of the tunnel and the square → octagon morph (blending each anchor's
 * point on a square with the same point on an octagon) all happen on the GPU.
 *
 * The clear core: the shader projects each piece's axis to the screen and shrinks any
 * piece that would reach inside the core radius (with a slightly ragged threshold per
 * piece, so the boundary reads as a circle). Modules are pooled: one that passes the
 * camera is reused at the far end, which always projects inside the core.
 *
 * Two draw calls: the instanced boxes and the particles. No per-frame allocations.
 */
import * as THREE from "three";
import { HOLE_STAGES, STRUCTURE } from "./binaryHoleConfig";

const BOX_VERTEX = `
#define PI 3.14159265
#define MODULES ${STRUCTURE.modules}
attribute vec3 aA;     // start anchor (s, r, u)
attribute vec3 aB;     // end anchor
attribute vec3 aSize;  // width, height, kind (0 metal, 1 metal + light strip, 2 glow cube, 3 panel)
attribute vec2 aMeta;  // module slot, seed

uniform vec2 uMod[MODULES]; // depth of the module ahead of the camera (modules), twist
uniform float uSpacing;
uniform float uRadius;
uniform float uMorph;
uniform float uSides;
uniform float uTwistStep;
uniform float uRoll;
uniform float uBend;
uniform float uTime;
uniform float uCore;
uniform float uCoreSoft;
uniform float uCoreRough;
uniform float uAspect;
uniform float uVis;
uniform float uNear;
uniform vec2 uCentre;

varying vec3 vNormal;
varying vec3 vView;
varying vec3 vLocal;
varying float vLen;
varying float vKind;
varying float vSeed;
varying float vDepth;
varying float vKeep;

vec2 rot2(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// A point s (0–1) around a regular polygon with apothem 1; corner 0 sits at PI / n.
vec2 poly(float s, float n) {
  s = fract(s);
  float k = floor(s * n);
  float f = s * n - k;
  float a0 = (k + 0.5) * 2.0 * PI / n;
  float a1 = a0 + 2.0 * PI / n;
  return mix(vec2(cos(a0), sin(a0)), vec2(cos(a1), sin(a1)), f) / cos(PI / n);
}

vec3 anchor(vec3 a, vec2 m) {
  float u = m.x + a.z;
  float d = u * uSpacing;
  vec2 xy = mix(poly(a.x, 4.0), poly(a.x, uSides), uMorph) * (uRadius + a.y);
  xy = rot2(xy, m.y + a.z * uTwistStep);
  // The tunnel bends gently away from the camera.
  xy += vec2(sin(d * 0.09 + uTime * 0.25), cos(d * 0.07 + uTime * 0.2)) * uBend * smoothstep(1.0, 8.0, d);
  return vec3(rot2(xy, uRoll), -d);
}

// Distance from the hole centre on screen, in viewport-height units x2 (NDC y).
vec2 screen(vec3 p) {
  vec4 c = projectionMatrix * vec4(p, 1.0);
  return c.xy / max(c.w, 1e-3) * vec2(uAspect, 1.0);
}

void main() {
  int slot = int(aMeta.x + 0.5);
  vec2 m = uMod[slot];
  vec3 a = anchor(aA, m);
  vec3 b = anchor(aB, m);
  float kind = aSize.z;
  float seed = aMeta.y;

  vec3 axis = b - a;
  float len = length(axis);
  vec3 dir = len > 1e-4 ? axis / len : vec3(1.0, 0.0, 0.0);
  vec3 mid = (a + b) * 0.5;
  vec3 radial = vec3(normalize(mid.xy + 1e-4), 0.0);
  vec3 up = abs(dot(dir, radial)) > 0.9 ? vec3(0.0, 0.0, 1.0) : radial;
  vec3 n2 = normalize(cross(dir, up));
  vec3 n1 = cross(n2, dir);
  // Beams overlap a little at their joints; cubes are cubes.
  float L = kind > 1.5 && kind < 2.5 ? aSize.x : len + aSize.x * 0.5;

  // Keep the core clear: the closest point of the piece's axis on screen, minus its thickness.
  float da = -a.z;
  float db = -b.z;
  float keep = smoothstep(uNear, uNear + 0.9, min(da, db));
  if (keep > 0.0) {
    vec2 sa = screen(a);
    vec2 sb = screen(b);
    vec2 sd = sb - sa;
    float h = clamp(-dot(sa, sd) / max(dot(sd, sd), 1e-6), 0.0, 1.0);
    float dist = length(sa + sd * h);
    float thick = 0.5 * max(aSize.x, aSize.y) * projectionMatrix[1][1] / max(-mid.z, 0.1);
    float edge = 2.0 * uCore * (1.0 + (seed - 0.5) * 2.0 * uCoreRough);
    keep *= smoothstep(edge, edge + 2.0 * uCoreSoft, dist - thick);
  }
  // Assemble and disassemble piece by piece.
  keep *= smoothstep(seed * 0.7, seed * 0.7 + 0.3, uVis);

  vec3 local = position * keep;
  vec3 p = mid + dir * local.x * L + n1 * local.y * aSize.x + n2 * local.z * aSize.y;
  vNormal = dir * normal.x + n1 * normal.y + n2 * normal.z;
  vView = p;
  vLocal = position;
  vLen = L;
  vKind = kind;
  vSeed = seed;
  vDepth = -p.z;
  vKeep = keep;
  gl_Position = projectionMatrix * vec4(p, 1.0);
  gl_Position.xy += uCentre * gl_Position.w;
}`;

const BOX_FRAGMENT = `
uniform vec3 uAccent;
uniform vec3 uAccent2;
uniform vec3 uMetal;
uniform float uTime;
uniform float uStrip;
uniform float uEdge;
uniform float uGlow;
uniform float uReflect;
uniform float uFog;
uniform float uIntensity;

varying vec3 vNormal;
varying vec3 vView;
varying vec3 vLocal;
varying float vLen;
varying float vKind;
varying float vSeed;
varying float vDepth;
varying float vKeep;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vView);
  vec3 accent = vSeed > 0.82 ? uAccent2 : uAccent;
  vec3 col;
  if (vKind > 1.5 && vKind < 2.5) {
    // Glowing cube.
    float flick = 0.7 + 0.3 * sin(uTime * (2.0 + vSeed * 6.0) + vSeed * 40.0);
    col = accent * uGlow * flick * (1.15 - 0.3 * max(dot(N, V), 0.0));
  } else {
    // Dark metal: grain, scratches along the beam, rough and glossy patches.
    float grain = hash(floor(vec2(vLocal.x * vLen * 24.0, (vLocal.y + vLocal.z) * 24.0)) + vSeed * 17.0);
    float scratch = smoothstep(0.94, 1.0, hash(floor(vec2(vLocal.x * vLen * 3.0, (vLocal.y - vLocal.z) * 60.0)) + vSeed));
    float rough = clamp(0.3 + 0.45 * vSeed + 0.2 * grain - 0.25 * scratch, 0.08, 0.95);
    float panel = step(2.5, vKind);
    vec3 base = uMetal * (0.75 + 0.5 * grain) * (1.0 + 0.5 * panel);
    float shin = mix(110.0, 8.0, rough);
    // A cool key light from above, and the hole's own light from deep ahead.
    vec3 L1 = normalize(vec3(-0.35, 0.75, 0.55));
    vec3 L2 = normalize(vec3(0.0, 0.0, -40.0) - vView);
    float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), shin) * (1.0 - rough);
    float s2 = pow(max(dot(N, normalize(L2 + V)), 0.0), shin) * (1.0 - rough);
    col = base * (0.3 + 0.9 * max(dot(N, L1), 0.0)) + vec3(0.62, 0.68, 0.8) * s1 * 0.55;
    col += accent * (base * max(dot(N, L2), 0.0) * 4.0 + s2 * uReflect);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    col += accent * fres * uReflect * (0.18 + 0.3 * panel);
    col += vec3(0.55) * scratch * (0.15 + s1);

    // Emissive edges: where two of the box's local coordinates reach a face.
    vec3 q = abs(vLocal) * 2.0;
    float median = max(min(q.x, q.y), min(max(q.x, q.y), q.z));
    col += accent * smoothstep(0.9, 0.995, median) * uEdge;

    // Light strips: a dashed band along the beam's side faces.
    if (vKind > 0.5 && vKind < 1.5) {
      float face = step(0.995, q.y);
      float band = 1.0 - smoothstep(0.16, 0.26, abs(vLocal.z));
      float dash = step(0.3, fract(vLocal.x * vLen * 0.7 + vSeed * 7.0 - uTime * 0.25));
      col += accent * uStrip * face * band * dash;
    }
    // Some panels carry a grid of lit cells.
    if (panel > 0.5 && vSeed > 0.7) {
      vec2 cellUv = vec2(vLocal.x * vLen * 3.0, vLocal.z * 3.0);
      vec2 g = fract(cellUv);
      float cell = step(0.2, g.x) * step(g.x, 0.8) * step(0.25, g.y) * step(g.y, 0.75) * step(0.995, q.y);
      col += accent * cell * 1.2 * step(0.45, hash(floor(cellUv) + vSeed));
    }
  }
  col *= exp(-vDepth * uFog) * uIntensity * smoothstep(0.0, 0.35, vKeep);
  gl_FragColor = vec4(col, 1.0);
}`;

const POINT_VERTEX = `
attribute vec4 aP; // angle, radius, phase (0–1 along the pooled length), seed
uniform float uTravel;
uniform float uSpan;
uniform float uSpacing;
uniform float uRoll;
uniform float uSize;
uniform float uVis;
uniform float uFog;
uniform vec2 uCentre;
varying float vAlpha;
varying float vSeed;
void main() {
  float u = fract(aP.z - uTravel / uSpan) * uSpan - 1.0;
  float d = max(u * uSpacing, 0.01);
  float a = aP.x + uRoll + aP.w * 0.3 * sin(u * 0.4);
  vec3 p = vec3(cos(a) * aP.y, sin(a) * aP.y, -d);
  gl_Position = projectionMatrix * vec4(p, 1.0);
  gl_Position.xy += uCentre * gl_Position.w;
  gl_PointSize = clamp(uSize * (0.6 + aP.w) / d, 0.0, uSize * 1.6);
  vAlpha = uVis * smoothstep(0.2, 1.2, d) * exp(-d * uFog);
  vSeed = aP.w;
}`;

const POINT_FRAGMENT = `
uniform vec3 uAccent;
uniform vec3 uAccent2;
varying float vAlpha;
varying float vSeed;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = exp(-dot(c, c) * 18.0) * vAlpha;
  vec3 col = vSeed > 0.85 ? vec3(1.0) : (vSeed > 0.6 ? uAccent2 : uAccent);
  gl_FragColor = vec4(col * a * 1.6, 1.0);
}`;

/* ── Geometry ─────────────────────────────────────────────────────────── */

const KIND = { metal: 0, strip: 1, glow: 2, panel: 3 } as const;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Piece = { a: [number, number, number]; b: [number, number, number]; w: number; h: number; kind: number; slot: number; seed: number; priority: number };

/** Every piece of every pooled module, most important first. */
function buildPieces(): Piece[] {
  const S = STRUCTURE;
  const pieces: Piece[] = [];
  const sides = 4 * S.beamsPerSide;
  // Perimeter of the square frame (apothem ~3): converts a length into a step in s.
  const ds = (length: number) => length / (8 * 3);
  for (let slot = 0; slot < S.modules; slot++) {
    const r = rng(slot * 7919 + 17);
    const add = (a: Piece["a"], b: Piece["b"], w: number, h: number, kind: number, detail: number) =>
      pieces.push({ a, b, w, h, kind, slot, seed: r(), priority: detail + r() * 0.99 });
    const strip = (chance: number) => (r() < chance ? KIND.strip : KIND.metal);

    // The frame: inner and outer rings joined by radial struts.
    for (const ring of [0, S.frameDepth]) {
      for (let j = 0; j < sides; j++) {
        if (r() < S.missingBeams) continue;
        const thick = ring ? 1.25 : 1;
        add([j / sides, ring, 0], [(j + 1) / sides, ring, 0], S.beamWidth * thick, S.beamDepth * thick, strip(0.25), 0);
      }
    }
    for (let j = 0; j < sides; j++) {
      if (j % S.beamsPerSide && r() < 0.6) continue;
      add([j / sides, 0, 0], [j / sides, S.frameDepth, 0], S.beamWidth * 0.8, S.beamDepth, KIND.metal, 0);
    }
    // An outer frame at the screen edges, broken in places.
    const outer = S.frameDepth + (S.shellReach - S.frameDepth) * 0.7;
    for (let j = 0; j < sides; j++) {
      if (r() < 0.45) continue;
      add([j / sides, outer, 0.2], [(j + 1) / sides, outer, 0.2], S.beamWidth * 1.8, S.beamDepth * 1.6, strip(0.15), 1);
    }
    // Girders to the next module: at the corners first, then anywhere.
    for (let g = 0; g < S.girders; g++) {
      const s = g < 4 ? g / 4 : r();
      const radius = g < 4 ? (g % 2 ? S.frameDepth : 0) : r() * S.shellReach;
      add([s, radius, 0], [s, radius, 1], 0.15, 0.15, strip(0.35), g < 4 ? 0 : 1);
    }
    // Diagonal braces across the frame's depth.
    for (let i = 0; i < S.braces; i++) {
      const s = Math.floor(r() * sides) / sides;
      add([s, 0, 0], [s, S.frameDepth, 1], 0.08, 0.08, KIND.metal, 1);
    }
    // Panels: thin plates around the outside.
    for (let i = 0; i < S.panels; i++) {
      const s = r();
      const radius = 0.25 + r() * S.shellReach * 0.8;
      const u = r();
      const length = 0.4 + r() * 1.1;
      add([s, radius, u], [s + ds(length), radius, u], 0.05, 0.3 + r() * 0.7, KIND.panel, 1);
    }
    // Greebles: blocks, denser toward the outside (the screen edges).
    for (let i = 0; i < S.greebles; i++) {
      const s = r();
      const radius = 0.2 + Math.sqrt(r()) * S.shellReach;
      const u = r();
      const length = 0.15 + r() * 0.6;
      const w = 0.08 + r() * 0.3;
      const h = 0.08 + r() * 0.3;
      const o = r();
      const b: Piece["b"] = o < 0.4 ? [s + ds(length), radius, u] : o < 0.75 ? [s, radius, u + length / 2.4] : [s, radius + length, u];
      add([s, radius, u], b, w, h, strip(0.12), 2);
    }
    // Glowing cubes: at the joints, and scattered.
    for (let i = 0; i < S.glowCubes; i++) {
      const atJoint = i < S.glowCubes / 2;
      const s = atJoint ? Math.floor(r() * sides) / sides : r();
      const radius = atJoint ? (r() < 0.5 ? 0 : S.frameDepth) + 0.18 : 0.3 + r() * S.shellReach;
      const u = atJoint ? 0 : r();
      const size = 0.06 + r() * 0.12;
      add([s, radius, u], [s + ds(size), radius, u], size, size, KIND.glow, 1);
    }
  }
  return pieces.sort((x, y) => x.priority - y.priority);
}

/* ── Runtime ──────────────────────────────────────────────────────────── */

export type TunnelFrame = {
  time: number;
  /** Hole progress t (0–1). */
  t: number;
  /** Distance travelled down the tunnel, in modules. */
  travel: number;
  morph: number;
  visible: number;
  roll: number;
  warp: number;
  centreX: number;
  centreY: number;
  aspect: number;
  /** Canvas px per CSS px. */
  pixelScale: number;
  intensity: number;
  accent: [number, number, number];
  accent2: [number, number, number];
};

export function createGirderTunnel() {
  const S = STRUCTURE;
  const pieces = buildPieces();
  const n = pieces.length;
  const aA = new Float32Array(n * 3);
  const aB = new Float32Array(n * 3);
  const aSize = new Float32Array(n * 3);
  const aMeta = new Float32Array(n * 2);
  pieces.forEach((p, i) => {
    aA.set(p.a, i * 3);
    aB.set(p.b, i * 3);
    aSize.set([p.w, p.h, p.kind], i * 3);
    aMeta.set([p.slot, p.seed], i * 2);
  });

  const box = new THREE.BoxGeometry(1, 1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = box.index;
  geometry.setAttribute("position", box.getAttribute("position"));
  geometry.setAttribute("normal", box.getAttribute("normal"));
  geometry.setAttribute("aA", new THREE.InstancedBufferAttribute(aA, 3));
  geometry.setAttribute("aB", new THREE.InstancedBufferAttribute(aB, 3));
  geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(aSize, 3));
  geometry.setAttribute("aMeta", new THREE.InstancedBufferAttribute(aMeta, 2));
  geometry.instanceCount = n;

  const mod = new Float32Array(S.modules * 2);
  const accent = new THREE.Vector3();
  const accent2 = new THREE.Vector3();
  const centre = new THREE.Vector2();
  const shared = {
    uTime: { value: 0 },
    uSpacing: { value: S.spacingStart as number },
    uRoll: { value: 0 },
    uVis: { value: 0 },
    uFog: { value: S.fog },
    uCentre: { value: centre },
    uAccent: { value: accent },
    uAccent2: { value: accent2 },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: BOX_VERTEX,
    fragmentShader: BOX_FRAGMENT,
    uniforms: {
      ...shared,
      uMod: { value: mod },
      uRadius: { value: S.radiusStart as number },
      uMorph: { value: 0 },
      uSides: { value: S.morphSides },
      uTwistStep: { value: S.twistPerModule },
      uBend: { value: S.bend as number },
      uCore: { value: S.coreRadius },
      uCoreSoft: { value: S.coreSoftness },
      uCoreRough: { value: S.coreRoughness },
      uAspect: { value: 1 },
      uNear: { value: 0.35 },
      uMetal: { value: new THREE.Vector3(...S.metal) },
      uStrip: { value: S.stripGain },
      uEdge: { value: S.edgeGain },
      uGlow: { value: S.glowGain },
      uReflect: { value: S.accentReflection },
      uIntensity: { value: 1 as number },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  // Particles drifting through the tunnel and the core.
  const span = S.modules;
  const pr = rng(4242);
  const pData = new Float32Array(S.particles * 4);
  for (let i = 0; i < S.particles; i++) {
    const radius = Math.pow(pr(), 0.7) * (S.radiusStart + S.shellReach);
    pData.set([pr() * Math.PI * 2, radius, pr(), pr()], i * 4);
  }
  const pGeometry = new THREE.BufferGeometry();
  // three counts vertices from `position`; the shader only reads aP.
  pGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(S.particles * 3), 3));
  pGeometry.setAttribute("aP", new THREE.BufferAttribute(pData, 4));
  const pMaterial = new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    uniforms: { ...shared, uTravel: { value: 0 }, uSpan: { value: span }, uSize: { value: 40 } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const points = new THREE.Points(pGeometry, pMaterial);
  points.frustumCulled = false;

  const group = new THREE.Group();
  group.add(mesh, points);

  const u = material.uniforms;
  const pu = pMaterial.uniforms;
  const smooth01 = (x: number) => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };

  return {
    group,
    /** Keep the most important fraction of pieces and particles (quality tiers). */
    setQuality(detail: number, particles: number) {
      geometry.instanceCount = Math.max(1, Math.round(n * detail));
      pGeometry.setDrawRange(0, Math.round(S.particles * particles));
    },
    update(f: TunnelFrame) {
      group.visible = f.visible > 0.001;
      if (!group.visible) return;
      // The tunnel compresses as we fall: modules close up and shrink toward the hole.
      const g = smooth01((f.t - HOLE_STAGES.structure[0]) / (HOLE_STAGES.morph[1] - HOLE_STAGES.structure[0]));
      const spacing = S.spacingStart + (S.spacingEnd - S.spacingStart) * g;
      const travel = f.travel;
      // Pool: module k sits k - travel modules ahead; its slot is k mod N.
      const first = Math.floor(travel) - 1;
      for (let j = 0; j < S.modules; j++) {
        const k = first + j;
        const slot = ((k % S.modules) + S.modules) % S.modules;
        mod[slot * 2] = k - travel;
        mod[slot * 2 + 1] = k * S.twistPerModule;
      }
      shared.uTime.value = f.time;
      shared.uSpacing.value = spacing;
      shared.uRoll.value = f.roll;
      shared.uVis.value = f.visible;
      centre.set(f.centreX, f.centreY);
      accent.set(...f.accent);
      accent2.set(...f.accent2);
      u.uRadius.value = S.radiusStart + (S.radiusEnd - S.radiusStart) * g;
      u.uMorph.value = f.morph;
      u.uBend.value = S.bend * f.warp;
      u.uAspect.value = f.aspect;
      u.uIntensity.value = f.intensity;
      pu.uTravel.value = travel;
      pu.uSize.value = 26 * f.pixelScale;
    },
    dispose() {
      box.dispose();
      geometry.dispose();
      material.dispose();
      pGeometry.dispose();
      pMaterial.dispose();
    },
  };
}
