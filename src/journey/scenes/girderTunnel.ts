/**
 * The girder tunnel that lines the binary black hole.
 *
 * Repeating modules along the depth axis, each a square frame of solid beams (two rings
 * joined by radial struts) with depth girders to the next module, braces, panels,
 * greebles and glowing cubes. Every piece is one instance of a unit box, anchored in
 * tunnel coordinates rather than world space:
 *   (s, r, u) = (position around the frame 0–1, radial offset from the frame, depth in modules)
 * The vertex shader turns anchors into world positions, so the module twist, the
 * compression of the tunnel and the square → polygon morph (blending each anchor's
 * point on a square with the same point on a hexagon) all happen on the GPU.
 *
 * The clear core: the shader projects each piece's axis to the screen and shrinks any
 * piece that would reach inside the core radius (with a slightly ragged threshold per
 * piece, so the boundary reads as a circle). Modules are pooled: one that passes the
 * camera is reused at the far end, which always projects inside the core.
 *
 * The polygon ending: the modules move their beam ends around the polygon from 4 to
 * POLYGON.sides corners, metal beams thin into glass rods, thin geodesic diagonals fade in
 * between modules, the clearing mask turns from a circle into the same polygon, and a second
 * pooled set of rings (DROSTE) repeats nested glass polygons inside the core at a constant
 * screen scale ratio, recycled to the far end, so the depth never runs out.
 *
 * Realism (all in the fragment shader, no extra draw calls):
 *  - local light spill: a jittered 3D field of lights, in tunnel space, lights nearby beams in
 *    each light's own colour (accent, secondary, a hue-flipped accent, white);
 *  - coloured haze: fog blends toward the stage colour rather than only darkening;
 *  - streaky surfaces: stretched, quantised blocks along each beam, with bumped normals;
 *  - procedural environment reflections: a few coloured soft boxes, no textures;
 *  - glass rods: fresnel, bright edges and reflections (geodesic struts and ring rods).
 *
 * Three draw calls: the modules, the rings and the particles. No per-frame allocations.
 */
import * as THREE from "three";
import { HOLE_STAGES, POLYGON, SAFETY, STRUCTURE } from "./binaryHoleConfig";

const BOX_VERTEX = `
#define PI 3.14159265
#define MODULES ${STRUCTURE.modules}
#define RINGS ${POLYGON.maxVisibleRings}
attribute vec3 aA;     // start anchor (s, r, u)
attribute vec3 aB;     // end anchor
attribute vec3 aSize;  // width, height, kind (0 metal, 1 metal + light strip, 2 glow cube, 3 panel, 4 glass rod)
attribute vec2 aMeta;  // module slot, seed

#ifdef DROSTE
uniform vec4 uRing[RINGS]; // depth (world), twist, alpha
uniform float uRingRadius;
#else
uniform vec2 uMod[MODULES]; // depth of the module ahead of the camera (modules), twist
#endif
uniform float uCoreShape;
uniform float uCoreSides;
uniform float uCoreAngle;
uniform float uSpacing;
uniform float uRadius;
uniform float uMorph;
uniform float uSides;
uniform float uThin;
uniform float uTwistStep;
uniform float uRoll;
uniform float uBend;
uniform float uTime;
uniform float uCore;
uniform float uCoreSoft;
uniform float uCoreRough;
uniform float uAspect;
uniform float uVis;
uniform float uGlints;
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

// Radius on screen under the core's shape: circle blending into a polygon (apothem metric).
float coreMetric(vec2 h) {
  float r = length(h);
  float seg = 2.0 * PI / uCoreSides;
  float x = mod(atan(h.y, h.x) - uCoreAngle, seg) - seg * 0.5;
  return mix(r, r * cos(x), uCoreShape);
}

#ifdef DROSTE
vec3 anchor(vec3 a, vec4 m) {
  vec2 xy = mix(poly(a.x, 4.0), poly(a.x, uSides), uMorph) * uRingRadius * (1.0 + a.y);
  xy = rot2(xy, m.y);
  return vec3(rot2(xy, uRoll), -(m.x + a.z));
}
#else
vec3 anchor(vec3 a, vec2 m) {
  float u = m.x + a.z;
  float d = u * uSpacing;
  vec2 xy = mix(poly(a.x, 4.0), poly(a.x, uSides), uMorph) * (uRadius + a.y);
  xy = rot2(xy, m.y + a.z * uTwistStep);
  // The tunnel bends gently away from the camera.
  xy += vec2(sin(d * 0.09 + uTime * 0.25), cos(d * 0.07 + uTime * 0.2)) * uBend * smoothstep(1.0, 8.0, d);
  return vec3(rot2(xy, uRoll), -d);
}
#endif

// Distance from the hole centre on screen, in viewport-height units x2 (NDC y).
vec2 screen(vec3 p) {
  vec4 c = projectionMatrix * vec4(p, 1.0);
  return c.xy / max(c.w, 1e-3) * vec2(uAspect, 1.0);
}

void main() {
  int slot = int(aMeta.x + 0.5);
#ifdef DROSTE
  vec4 m = uRing[slot];
#else
  vec2 m = uMod[slot];
#endif
  vec3 a = anchor(aA, m);
  vec3 b = anchor(aB, m);
  float kind = aSize.z;
  float seed = aMeta.y;

  // Cross-section: plain metal beams thin into glass rods as the modules become polygons.
  vec2 wh = aSize.xy;
#ifndef DROSTE
  if (kind < 1.5) wh *= mix(1.0, uThin, uMorph);
  if (kind > 3.5) wh *= 0.9;
#endif

  vec3 axis = b - a;
  float len = length(axis);
  vec3 dir = len > 1e-4 ? axis / len : vec3(1.0, 0.0, 0.0);
  vec3 mid = (a + b) * 0.5;
  vec3 radial = vec3(normalize(mid.xy + 1e-4), 0.0);
  vec3 up = abs(dot(dir, radial)) > 0.9 ? vec3(0.0, 0.0, 1.0) : radial;
  vec3 n2 = normalize(cross(dir, up));
  vec3 n1 = cross(n2, dir);
  // Beams overlap a little at their joints; cubes are cubes.
  float L = kind > 1.5 && kind < 2.5 ? aSize.x : len + wh.x * 0.5;

#ifdef DROSTE
  // Rings live inside the core: they fade in and out with their own alpha.
  float keep = smoothstep(seed * 0.7, seed * 0.7 + 0.3, m.z);
#else
  // Keep the core clear: the closest point of the piece's axis on screen (under the core's
  // circle-to-polygon shape), minus its thickness.
  float da = -a.z;
  float db = -b.z;
  float keep = smoothstep(uNear, uNear + 0.9, min(da, db));
  // Geodesic struts only exist once the modules turn into polygons.
  if (kind > 3.5) keep *= smoothstep(0.05, 0.5, uMorph);
  if (keep > 0.0) {
    vec2 sa = screen(a);
    vec2 sb = screen(b);
    float dist = 1e3;
    for (int i = 0; i <= 6; i++) dist = min(dist, coreMetric(mix(sa, sb, float(i) / 6.0)));
    float thick = 0.5 * max(wh.x, wh.y) * projectionMatrix[1][1] / max(-mid.z, 0.1);
    float edge = 2.0 * uCore * (1.0 + (seed - 0.5) * 2.0 * uCoreRough);
    keep *= smoothstep(edge, edge + 2.0 * uCoreSoft, dist - thick);
  }
#endif
  // Assemble and disassemble piece by piece; the glowing cubes come out of the dark first.
  float vis = kind > 1.5 && kind < 2.5 ? uGlints : uVis;
  keep *= smoothstep(seed * 0.7, seed * 0.7 + 0.3, vis);

  vec3 local = position * keep;
  vec3 p = mid + dir * local.x * L + n1 * local.y * wh.x + n2 * local.z * wh.y;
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
uniform float uRoll;
uniform float uStrip;
uniform float uEdge;
uniform float uGlow;
uniform float uReflect;
uniform float uFog;
uniform float uIntensity;
uniform float uHaze;
uniform float uSpill;
uniform float uZShift;
uniform float uStreak;
uniform float uEnv;
uniform float uGlass;
uniform float uLit;
uniform float uRacing;
uniform float uNearFade;
uniform float uNearDim;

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

vec3 hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

vec2 rot2(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// A handful of coloured soft boxes: cheap, texture-free reflections (view space direction).
vec3 envColour(vec3 R, vec3 a, vec3 b) {
  float k1 = smoothstep(0.55, 0.95, dot(R, normalize(vec3(0.5, 0.6, -0.6))));
  float k2 = smoothstep(0.6, 0.97, dot(R, normalize(vec3(-0.7, -0.2, -0.7))));
  float k3 = smoothstep(0.5, 0.95, dot(R, vec3(0.0, 0.0, -1.0)));
  float k4 = smoothstep(0.7, 0.98, dot(R, normalize(vec3(0.0, -1.0, 0.3))));
  return a * k1 * 1.4 + b * k2 * 1.2 + mix(a, vec3(1.0), 0.5) * k3 * 1.6 + vec3(0.7, 0.8, 1.0) * k4 * 0.6;
}

// Light spill: a jittered 3D field of lights fixed to the tunnel (so they travel with the
// girders). Each cell may hold one light, in the accent, the secondary, a hue-flipped accent or white.
vec3 spillLight(vec3 pos, vec3 n) {
  const float CELL = 2.6;
  vec3 base = floor(pos / CELL - 0.5);
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    for (int j = 0; j < 2; j++) {
      for (int i = 0; i < 2; i++) {
        vec3 cell = base + vec3(float(i), float(j), float(k));
        vec3 h = hash3(cell);
        if (h.x < 0.42) continue;
        vec3 h2 = hash3(cell + 3.1);
        vec3 lp = (cell + 0.15 + 0.7 * hash3(cell + 7.3)) * CELL;
        vec3 lc = h2.x < 0.45 ? uAccent : (h2.x < 0.72 ? uAccent2 : (h2.x < 0.88 ? uAccent.bgr : vec3(1.0)));
        vec3 d = lp - pos;
        float d2 = dot(d, d);
        float att = 1.0 / (1.0 + d2 * 1.6);
        float ndl = max(dot(n, d * inversesqrt(d2 + 1e-4)), 0.0) * 0.8 + 0.2;
        float flick = 0.75 + 0.25 * sin(uTime * (1.5 + h2.y * 5.0) + h2.z * 30.0);
        acc += lc * att * att * ndl * flick;
      }
    }
  }
  return acc;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vView);
  vec3 accent = vSeed > 0.82 ? uAccent2 : uAccent;
  vec3 col;
  vec3 q = abs(vLocal) * 2.0;
  float panel = step(2.5, vKind) * step(vKind, 3.5);

  if (vKind > 1.5 && vKind < 2.5) {
    // Glowing cube.
    // Two-tone clusters: about half the cubes take the second colour, a few burn white.
    float flick = 0.7 + 0.3 * sin(uTime * (2.0 + vSeed * 6.0) + vSeed * 40.0);
    vec3 tone = vSeed > 0.93 ? vec3(1.0) : (vSeed > 0.5 ? uAccent2 : uAccent);
    col = tone * uGlow * flick * (1.15 - 0.3 * max(dot(N, V), 0.0));
  } else if (vKind > 3.5) {
    // Glass rod: fresnel rim, bright edges, a travelling spark, coloured reflections.
    float NV = max(dot(N, V), 0.0);
    float fres = pow(1.0 - NV, 2.5);
    float median = max(min(q.x, q.y), min(max(q.x, q.y), q.z));
    vec3 R = reflect(-V, N);
    float dash = step(0.55, fract(vLocal.x * vLen * 0.5 + vSeed * 9.0 - uTime * 0.3));
    col = accent * (0.1 + fres * 1.5 + smoothstep(0.88, 0.995, median) * uEdge * 3.0 + dash * (1.0 - NV) * 0.5);
    col += envColour(R, accent, uAccent2) * (0.15 + fres) * (0.3 + 0.7 * uEnv);
    col *= uGlass;
  } else {
    // Streaky surface: blocks stretched along the beam (like datamoshed glass), each with its own
    // shade, and a bump on the normal so highlights break up.
    float along = (vLocal.x + 0.5) * vLen;
    float freq = mix(1.5, 8.0, hash(vec2(vSeed, 3.3)));
    vec2 bc = vec2(floor(along * freq), floor((vLocal.y + vLocal.z + 1.0) * 2.0));
    float bh = hash(bc + vSeed * 53.0);
    float smear = smoothstep(0.88, 1.0, bh);
    N = normalize(N + (vec3(hash(bc + 1.7), hash(bc + 4.1), hash(bc + 8.3)) - 0.5) * 0.45 * uStreak);

    // Dark metal: grain, scratches along the beam, rough and glossy patches.
    float grain = hash(floor(vec2(vLocal.x * vLen * 24.0, (vLocal.y + vLocal.z) * 24.0)) + vSeed * 17.0);
    float scratch = smoothstep(0.94, 1.0, hash(floor(vec2(vLocal.x * vLen * 3.0, (vLocal.y - vLocal.z) * 60.0)) + vSeed));
    float rough = clamp(0.3 + 0.45 * vSeed + 0.2 * grain - 0.25 * scratch - 0.15 * smear * uStreak, 0.08, 0.95);
    vec3 base = uMetal * (0.75 + 0.5 * grain) * (1.0 + 0.5 * panel) * mix(1.0, 0.55 + 0.9 * bh, uStreak);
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

    // Coloured reflections of the environment, strongest on glossy patches and at grazing angles.
    vec3 R = reflect(-V, N);
    col += envColour(R, accent, uAccent2) * uEnv * (1.0 - rough) * (0.1 + fres * 1.2) * (1.0 + 0.5 * panel);

    // Nearby lights tint the beams in their own colour.
    if (uSpill > 0.001) {
      vec3 pos = vec3(rot2(vView.xy, -uRoll), vView.z - uZShift);
      vec3 nn = vec3(rot2(N.xy, -uRoll), N.z);
      float baseLum = dot(base, vec3(0.333));
      col += spillLight(pos, nn) * uSpill * 1.3 * (0.6 + 4.0 * baseLum);
    }

    // Bright smeared streaks.
    col += mix(accent, vec3(1.0), 0.3) * smear * 0.4 * uStreak;

    // Emissive edges: where two of the box's local coordinates reach a face.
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
    // The metal lattice brightens out of the dark after the first glints.
    col *= uLit;
  }
  // Distance fog that blends toward the stage colour: the whole space glows with it.
  float f = exp(-vDepth * uFog);
  col = col * f + uAccent * uHaze * (1.0 - f);
  col *= uIntensity * smoothstep(0.0, 0.35, vKeep);
  // Photosensitivity guard: while the tunnel races, pieces close to the camera dim.
  col *= 1.0 - uRacing * uNearDim * (1.0 - smoothstep(0.3, uNearFade, vDepth));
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

const KIND = { metal: 0, strip: 1, glow: 2, panel: 3, glass: 4 } as const;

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
        add([j / sides, ring, 0], [(j + 1) / sides, ring, 0], S.beamWidth * thick, S.beamDepth * thick, strip(0.16), 0);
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
      add([s, radius, 0], [s, radius, 1], 0.15, 0.15, strip(0.25), g < 4 ? 0 : 1);
    }
    // Lattice: depth girders along every few joints of each ring, so the walls read as cells.
    const step = Math.max(1, Math.round(sides / S.latticeGirders));
    for (const radius of [0, S.frameDepth, outer]) {
      for (let j = 0; j < sides; j += step) {
        if (radius === outer && r() < 0.4) continue;
        add([j / sides, radius, 0], [j / sides, radius, 1], 0.12, 0.12, strip(0.08), radius ? 1 : 0);
      }
    }
    // Diagonal braces across the frame's depth.
    for (let i = 0; i < S.braces; i++) {
      const s = Math.floor(r() * sides) / sides;
      add([s, 0, 0], [s, S.frameDepth, 1], 0.08, 0.08, KIND.metal, 1);
    }
    // Geodesic struts: thin glass diagonals from a frame point to the next module, one side
    // further round. They fade in as the modules turn into polygons.
    for (let i = 0; i < S.geodesic; i++) {
      const j = Math.floor(r() * sides);
      const dir = r() < 0.5 ? 1 : -1;
      const radius = r() < 0.5 ? 0 : S.frameDepth;
      add([j / sides, radius, 0], [(j + dir * S.beamsPerSide) / sides, radius, 1], 0.06, 0.06, KIND.glass, 1);
    }
    // Web: glass chords across the frame's corners (same ring, or inner to outer ring);
    // with the struts they make a web of triangles once the modules become polygons.
    for (let i = 0; i < S.webChords; i++) {
      const s0 = r();
      const s1 = s0 + (r() < 0.5 ? 1 : -1) * (0.08 + r() * 0.14);
      const r0 = r() < 0.5 ? 0 : S.frameDepth * r();
      const r1 = r() < 0.5 ? r0 : S.frameDepth;
      const u0 = r() < 0.6 ? 0 : r();
      add([s0, r0, u0], [s1, r1, u0 + (r() < 0.3 ? 0.5 : 0)], 0.05, 0.05, KIND.glass, 1);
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
    // Glint clusters: a handful of small glowing cubes around a lattice joint.
    const joints = [0, S.frameDepth, outer];
    const [lo, hi] = S.glintsPerCluster;
    for (let c = 0; c < S.glintClusters; c++) {
      const s = Math.floor(r() * sides) / sides;
      const radius = joints[Math.floor(r() * joints.length)];
      const u = r() < 0.6 ? 0 : 0.5;
      const count = lo + Math.floor(r() * (hi - lo + 1));
      for (let i = 0; i < count; i++) {
        const size = 0.035 + r() * 0.09;
        const cs = s + (r() - 0.5) * ds(0.6);
        const cr = Math.max(0, radius + (r() - 0.5) * 0.4) + 0.12;
        const cu = u + (r() - 0.5) * 0.18;
        add([cs, cr, cu], [cs + ds(size), cr, cu], size, size, KIND.glow, c < 3 ? 0 : 1);
      }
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

/** Pieces of each pooled nested polygon ring (anchors in ring radii; z in world units). */
function buildRingPieces(): Piece[] {
  const pieces: Piece[] = [];
  const segments = 12; // 3 per square side, 2 per hexagon side
  const ds = (length: number) => length / (6 * 2 * Math.tan(Math.PI / 6) * POLYGON.ringRadius);
  for (let slot = 0; slot < POLYGON.maxVisibleRings; slot++) {
    const r = rng(slot * 4057 + 91);
    const add = (a: Piece["a"], b: Piece["b"], w: number, h: number, kind: number) =>
      pieces.push({ a, b, w, h, kind, slot, seed: r(), priority: 0 });
    for (let j = 0; j < segments; j++) {
      // The ring: alternating a thin glass rod and a solid segment, plus a light line just inside it.
      if (j % 2) add([j / segments, 0, 0], [(j + 1) / segments, 0, 0], 0.1, 0.13, KIND.metal);
      else add([j / segments, 0, 0], [(j + 1) / segments, 0, 0], 0.07, 0.09, KIND.glass);
      add([j / segments, -0.09, 0.02], [(j + 1) / segments, -0.09, 0.02], 0.035, 0.035, KIND.strip);
    }
    for (let k = 0; k < 6; k++) {
      const s = k / 6;
      add([s, 0, 0], [s, 0.32, 0.05], 0.09, 0.12, KIND.metal); // corner stub
      add([s, 0.02, -0.05], [s + ds(0.16), 0.02, -0.05], 0.16, 0.16, KIND.glow); // corner node
      // A chord across the ring: with the others it draws a geodesic star inside the polygon.
      add([s, 0, 0.02], [(k + 2) / 6, 0, 0.02], 0.035, 0.035, KIND.glass);
      const g = r();
      add([g, 0.12 + r() * 0.3, 0], [g + ds(0.2 + r() * 0.3), 0.12 + r() * 0.3, 0.1], 0.07 + r() * 0.1, 0.08 + r() * 0.12, r() < 0.3 ? KIND.panel : KIND.metal);
    }
  }
  return pieces;
}

function instancedBoxes(pieces: Piece[], box: THREE.BoxGeometry) {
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
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = box.index;
  geometry.setAttribute("position", box.getAttribute("position"));
  geometry.setAttribute("normal", box.getAttribute("normal"));
  geometry.setAttribute("aA", new THREE.InstancedBufferAttribute(aA, 3));
  geometry.setAttribute("aB", new THREE.InstancedBufferAttribute(aB, 3));
  geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(aSize, 3));
  geometry.setAttribute("aMeta", new THREE.InstancedBufferAttribute(aMeta, 2));
  geometry.instanceCount = n;
  return geometry;
}

/* ── Runtime ──────────────────────────────────────────────────────────── */

export type TunnelFrame = {
  time: number;
  /** Hole progress t (0–1). */
  t: number;
  /** Distance travelled down the tunnel, in modules. */
  travel: number;
  /** 0 → 1: modules and rings go from 4 sides to POLYGON.sides; the core from circle to polygon. */
  polygon: number;
  /** Visibility of the nested polygon rings (0–1). */
  rings: number;
  /** Screen angle offset of the core polygon (radians). */
  coreAngle: number;
  /** Radius of the dark core in NDC-y units (rings fade before they reach it). */
  coreDark: number;
  visible: number;
  roll: number;
  warp: number;
  centreX: number;
  centreY: number;
  aspect: number;
  /** Canvas px per CSS px. */
  pixelScale: number;
  intensity: number;
  /** Coloured haze amount (0–1), from hazeAt(t). */
  haze: number;
  /** Visibility of the glowing cubes (they arrive before the lattice). */
  glints: number;
  /** Brightness of the metal lattice as it comes out of the dark (0–1). */
  lit: number;
  /** 0 → 1: the straight lattice starts to spiral (STRUCTURE.twistPerModule → twistFinale). */
  twist: number;
  /** 0 → 1: how fast the tunnel is racing (SAFETY.speedCalm → speedFast); near pieces dim. */
  racing: number;
  accent: [number, number, number];
  accent2: [number, number, number];
};

export function createGirderTunnel() {
  const S = STRUCTURE;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const pieces = buildPieces();
  const n = pieces.length;
  const geometry = instancedBoxes(pieces, box);
  const ringGeometry = instancedBoxes(buildRingPieces(), box);

  const mod = new Float32Array(S.modules * 2);
  const ringData = new Float32Array(POLYGON.maxVisibleRings * 4);
  const accent = new THREE.Vector3();
  const accent2 = new THREE.Vector3();
  const centre = new THREE.Vector2();
  // Uniforms shared by reference between the materials.
  const shared = {
    uTime: { value: 0 },
    uSpacing: { value: S.spacingStart as number },
    uRoll: { value: 0 },
    uVis: { value: 0 },
    uGlints: { value: 0 },
    uLit: { value: 1 },
    uRacing: { value: 0 },
    uNearFade: { value: SAFETY.nearFade as number },
    uNearDim: { value: SAFETY.nearDim as number },
    uCentre: { value: centre },
    uAccent: { value: accent },
    uAccent2: { value: accent2 },
    uMorph: { value: 0 },
    uSides: { value: POLYGON.sides as number },
    uThin: { value: S.glassRodScale as number },
    uCoreShape: { value: 0 },
    uCoreSides: { value: POLYGON.sides as number },
    uCoreAngle: { value: 0 },
    uAspect: { value: 1 },
    uIntensity: { value: 1 as number },
    uMetal: { value: new THREE.Vector3(...S.metal) },
    uStrip: { value: S.stripGain as number },
    uEdge: { value: S.edgeGain as number },
    uGlow: { value: S.glowGain as number },
    uReflect: { value: S.accentReflection as number },
    uHaze: { value: 0 },
    uStreak: { value: S.streak as number },
    uEnv: { value: S.env as number },
    uGlass: { value: S.glassGain as number },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: BOX_VERTEX,
    fragmentShader: BOX_FRAGMENT,
    uniforms: {
      ...shared,
      uFog: { value: S.fog as number },
      uMod: { value: mod },
      uRadius: { value: S.radiusStart as number },
      uTwistStep: { value: S.twistPerModule as number },
      uBend: { value: S.bend as number },
      uCore: { value: S.coreRadius as number },
      uCoreSoft: { value: S.coreSoftness },
      uCoreRough: { value: S.coreRoughness },
      uNear: { value: 0.35 },
      // Light spill is anchored to the tunnel: uZShift keeps the light field moving with the girders.
      uSpill: { value: S.spill as number },
      uZShift: { value: 0 },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  // Nested polygon rings inside the core: no distance fog (they fade per ring instead), no spill.
  const ringMaterial = new THREE.ShaderMaterial({
    defines: { DROSTE: "" },
    vertexShader: BOX_VERTEX,
    fragmentShader: BOX_FRAGMENT,
    uniforms: {
      ...shared,
      uVis: { value: 1 },
      uGlints: { value: 1 },
      uLit: { value: 1 },
      uFog: { value: 0 },
      uRing: { value: ringData },
      uRingRadius: { value: POLYGON.ringRadius },
      uSpill: { value: 0 },
      uZShift: { value: 0 },
    },
  });
  const rings = new THREE.Mesh(ringGeometry, ringMaterial);
  rings.frustumCulled = false;
  let ringCount: number = POLYGON.maxVisibleRings;

  // Particles drifting through the tunnel and the core; a fifth stream along the axis.
  const span = S.modules;
  const pr = rng(4242);
  const pData = new Float32Array(S.particles * 4);
  for (let i = 0; i < S.particles; i++) {
    const radius = i % 5 === 0 ? 0.05 + pr() * 0.5 : Math.pow(pr(), 0.7) * (S.radiusStart + S.shellReach);
    pData.set([pr() * Math.PI * 2, radius, pr(), pr()], i * 4);
  }
  const pGeometry = new THREE.BufferGeometry();
  // three counts vertices from `position`; the shader only reads aP.
  pGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(S.particles * 3), 3));
  pGeometry.setAttribute("aP", new THREE.BufferAttribute(pData, 4));
  const pMaterial = new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    uniforms: { ...shared, uFog: { value: S.fog as number }, uTravel: { value: 0 }, uSpan: { value: span }, uSize: { value: 40 } },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const points = new THREE.Points(pGeometry, pMaterial);
  points.frustumCulled = false;

  const group = new THREE.Group();
  group.add(mesh, rings, points);

  const u = material.uniforms;
  const pu = pMaterial.uniforms;
  const smooth01 = (x: number) => {
    const c = Math.min(1, Math.max(0, x));
    return c * c * (3 - 2 * c);
  };
  // Focal length of the stage camera (fov 68°), for placing rings by their screen size.
  const focal = 1 / Math.tan((68 * Math.PI) / 360);
  // Quality flags (set by setQuality): the light spill and the reflections are skipped on weak GPUs.
  let spillQ = 1;
  let envQ = 1;

  return {
    group,
    /** Keep the most important fraction of pieces and particles, fewer rings, and the optional looks (quality tiers). */
    setQuality(detail: number, particles: number, ringLimit: number, spill = 1, env = 1) {
      geometry.instanceCount = Math.max(1, Math.round(n * detail));
      pGeometry.setDrawRange(0, Math.round(S.particles * particles));
      ringCount = Math.max(4, Math.min(POLYGON.maxVisibleRings, ringLimit));
      spillQ = spill;
      envQ = env;
    },
    update(f: TunnelFrame) {
      group.visible = f.visible > 0.001 || f.glints > 0.001 || f.rings > 0.001;
      if (!group.visible) return;
      // The tunnel compresses as we fall: modules close up and shrink toward the hole.
      const g = smooth01((f.t - HOLE_STAGES.structure[0]) / (HOLE_STAGES.polygon[1] - HOLE_STAGES.structure[0]));
      const spacing = S.spacingStart + (S.spacingEnd - S.spacingStart) * g;
      const travel = f.travel;
      // Pool: module k sits k - travel modules ahead; its slot is k mod N. The twist grows with
      // the distance ahead, so the lattice runs straight and then winds into a spiral that
      // unwinds as each module comes past.
      const twistStep = S.twistPerModule + (S.twistFinale - S.twistPerModule) * f.twist;
      const first = Math.floor(travel) - 1;
      for (let j = 0; j < S.modules; j++) {
        const k = first + j;
        const slot = ((k % S.modules) + S.modules) % S.modules;
        mod[slot * 2] = k - travel;
        mod[slot * 2 + 1] = (k - travel) * twistStep;
      }

      // Nested rings: ring k sits u = k - ringTravel layers in. Its screen size is
      // core * ratio^u, so its depth is d0 / ratio^u: every layer looks like the last, smaller.
      const ringTravel = travel * POLYGON.ringsPerModule;
      const ratio = POLYGON.ringScaleRatio;
      const outer = 2 * S.coreRadius * 0.94; // just inside the clear core (NDC-y units)
      const d0 = (POLYGON.ringRadius * focal) / outer;
      const firstRing = Math.floor(ringTravel);
      ringData.fill(0);
      for (let j = 0; j < ringCount; j++) {
        const k = firstRing + j;
        const slot = ((k % ringCount) + ringCount) % ringCount;
        const layer = k - ringTravel; // -1 … ringCount - 1
        const size = outer * Math.pow(ratio, layer);
        const o = slot * 4;
        ringData[o] = d0 / Math.pow(ratio, layer);
        ringData[o + 1] = k * POLYGON.twistPerRing;
        ringData[o + 2] =
          f.rings *
          smooth01((layer + 0.8) / 0.8) * // passing out through the core edge
          smooth01((ringCount - 1 - layer) / POLYGON.farFade) * // far end
          smooth01((size - f.coreDark * 1.1) / (f.coreDark * 1.2 + 1e-3)); // never over the dark core
      }

      shared.uTime.value = f.time;
      shared.uSpacing.value = spacing;
      shared.uRoll.value = f.roll;
      shared.uVis.value = f.visible;
      shared.uGlints.value = f.glints;
      shared.uRacing.value = f.racing;
      shared.uLit.value = f.lit;
      centre.set(f.centreX, f.centreY);
      accent.set(...f.accent);
      accent2.set(...f.accent2);
      shared.uMorph.value = f.polygon;
      shared.uCoreShape.value = f.polygon;
      shared.uCoreAngle.value = f.coreAngle;
      shared.uAspect.value = f.aspect;
      shared.uIntensity.value = f.intensity;
      shared.uHaze.value = f.haze * f.intensity;
      shared.uEnv.value = S.env * envQ;
      u.uRadius.value = S.radiusStart + (S.radiusEnd - S.radiusStart) * g;
      u.uBend.value = S.bend * f.warp;
      u.uTwistStep.value = twistStep;
      // The lattice recedes to a vanishing point; the clear core opens up for the polygon ending.
      u.uCore.value = S.latticeCore + (S.coreRadius - S.latticeCore) * f.polygon;
      // Module k sits at depth (k - travel) * spacing, so the light field is shifted by travel * spacing.
      u.uSpill.value = S.spill * spillQ * f.intensity;
      u.uZShift.value = travel * spacing;
      pu.uTravel.value = travel;
      pu.uSize.value = 26 * f.pixelScale;
    },
    dispose() {
      box.dispose();
      geometry.dispose();
      ringGeometry.dispose();
      material.dispose();
      ringMaterial.dispose();
      pGeometry.dispose();
      pMaterial.dispose();
    },
  };
}