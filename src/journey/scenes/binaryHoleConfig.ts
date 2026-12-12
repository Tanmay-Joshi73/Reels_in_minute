/**
 * Tuning for the binary black hole (Craft, "Event horizon").
 *
 * Every stage is a window of `t`, the hole's own 0 → 1 progress (the HUD's percentage;
 * BINARY_HOLE.run in timeline.ts maps the story scroll onto it). Nothing here depends on
 * wall-clock time, so scrolling backwards plays the whole fall in reverse.
 *
 *   0 ──decode──▶ 0.42                         imagery dissolves into 0s and 1s (centre first)
 *   0 ───────────fall───────────▶ 0.86         accelerating fall, roll, tunnel warp
 *     0.04 ─────────structure─────────▶ 0.9    girder tunnel lines the screen edges
 *   colour: red ▶ 0.33 cyan ▶ 0.66 green ▶ violet with the morph
 *                         0.74 ─morph─▶ 0.84   square modules → octagons, violet
 *                              0.8 swallow 0.88   binary is pulled into the centre
 *                                0.85 through 0.9 flash as we pass through
 *                                 0.87 emerge 0.95 the next frame zooms out of the centre
 *                                  0.89 rebuild 0.995 binary resolves into the finished frame
 */
export const HOLE_STAGES = {
  decode: [0.0, 0.42],
  fall: [0.0, 0.86],
  pull: [0.1, 0.4], // gravity (swirl + inward pull) ramps in; it lets go while passing through
  shards: [0.14, 0.72], // glass panes flash in this window
  fold: [0.22, 0.7], // spiral of mirrored copies in this window
  structure: [0.04, 0.9],
  morph: [0.74, 0.84],
  swallow: [0.8, 0.88],
  through: [0.85, 0.9],
  emerge: [0.87, 0.95],
  rebuild: [0.89, 0.995],
} as const;

/** HUD status labels (shown while t is below `until`). */
export const HOLE_PHASES = [
  { until: 0.16, label: "Decoding frame" },
  { until: 0.42, label: "Breaking into binary" },
  { until: 0.74, label: "Event horizon" },
  { until: HOLE_STAGES.emerge[0], label: "Crossing over" },
  { until: 0.97, label: "Rebuilding the cut" },
  { until: Infinity, label: "Cut ready" },
];

type RGB = readonly [number, number, number];

export const HOLE_CONFIG = {
  colors: {
    /** Binary glyph tint by depth (black hole shader): outer → middle → deep, violet in the morph. */
    outer: [1.0, 0.3, 0.44] as RGB,
    middle: [0.36, 0.78, 1.0] as RGB,
    deep: [0.58, 1.0, 0.72] as RGB,
    violet: [0.68, 0.4, 1.0] as RGB,
    flash: [0.95, 0.86, 1.0] as RGB,
    dissolveEdge: [1.0, 0.72, 0.55] as RGB,
  },
  fall: {
    /** Camera roll (radians) reached by the end of the fall. */
    roll: 0.6,
    /** Idle roll wobble (radians) so a paused scroll still breathes. */
    wobble: 0.04,
    /** How much the frame swells as we approach (perspective). */
    swell: 0.55,
    /** Tunnel warping amount. */
    warp: 1,
  },
  /** Binary tunnel walls (in the black hole shader). 0 turns them off. */
  tunnel: { intensity: 0.45 },
  swallowZoom: 0.03,
  flash: 1.3,
  /** prefers-reduced-motion: multipliers for speed (travel, spin, roll) and intensity. */
  reducedMotion: { speed: 0.35, intensity: 0.6 },
} as const;

/**
 * The girder tunnel (girderTunnel.ts): square frames of solid beams repeating along the
 * depth axis, each turned a little further, with girders, braces, panels, greebles and
 * glowing cubes. Nothing solid is drawn inside the clear core.
 */
export const STRUCTURE = {
  /** Clear core radius as a fraction of viewport height. Nothing solid crosses it. */
  coreRadius: 0.3,
  /** Raggedness of the core's edge (fraction of the radius), so square pieces read as a circle. */
  coreRoughness: 0.12,
  /** Fade band outside the core, as a fraction of viewport height. */
  coreSoftness: 0.05,

  /** Pooled modules (frames). They recycle to the far end, which is always inside the core. */
  modules: 24,
  /** Module spacing (world units), entrance → deep inside: the tunnel compresses. */
  spacingStart: 2.4,
  spacingEnd: 0.75,
  /** Inner (apothem) radius of a frame, entrance → deep inside. */
  radiusStart: 3.3,
  radiusEnd: 2.7,
  /** Radial depth of a frame (outer ring offset) and how far the outer architecture reaches. */
  frameDepth: 1.1,
  shellReach: 3.4,
  /** Twist per module (radians): the tunnel spirals. */
  twistPerModule: 0.07,
  /** Polygon the square frames morph into (6 = hexagon, 8 = octagon). */
  morphSides: 8,

  /** Travel through the fall, in modules, and its ease-in exponent (> 1 accelerates). */
  travel: 26,
  accel: 2.0,
  /** Extra rush while everything is swallowed (modules). */
  swallowRush: 4,
  /** Idle drift (modules per second) so a resting scroll still moves. */
  drift: 0.18,
  /** Slight bend in the tunnel. */
  bend: 0.35,

  /** Per-module piece counts (full quality; tiers scale them down). */
  beamsPerSide: 4, // segments per square side, per ring
  missingBeams: 0.1, // chance a ring segment is missing
  girders: 8, // depth girders to the next module
  braces: 4,
  panels: 10,
  greebles: 22,
  glowCubes: 12,

  /** Beam cross-section (world units). */
  beamWidth: 0.2,
  beamDepth: 0.26,

  /** Drifting particles (points) through the tunnel and core. */
  particles: 700,

  /** Emissive accent colour by t: red → cyan → green, then violet with the morph. */
  stageColors: [
    { at: 0.0, rgb: [1.0, 0.22, 0.38] as RGB },
    { at: 0.26, rgb: [1.0, 0.28, 0.45] as RGB },
    { at: 0.4, rgb: [0.25, 0.85, 1.0] as RGB },
    { at: 0.58, rgb: [0.3, 0.9, 1.0] as RGB },
    { at: 0.7, rgb: [0.45, 1.0, 0.72] as RGB },
    { at: HOLE_STAGES.morph[0], rgb: [0.5, 1.0, 0.75] as RGB },
    { at: HOLE_STAGES.morph[1], rgb: [0.72, 0.38, 1.0] as RGB },
    { at: 1.0, rgb: [0.85, 0.45, 1.0] as RGB },
  ],
  /** Secondary accent (a few cubes and strips) reads this far ahead in the stage colours. */
  secondaryOffset: 0.3,
  /** Metal body base colour (kept dark) and how much the accent light reflects off it. */
  metal: [0.035, 0.038, 0.048] as RGB,
  accentReflection: 0.55,
  /** Emissive gains. */
  stripGain: 2.4,
  edgeGain: 0.35,
  glowGain: 2.6,
  /** Fog density toward the far end. */
  fog: 0.045,
} as const;

export const POST = {
  bloom: { strength: 1.05, radius: 0.55, threshold: 0.42 },
  /** Chromatic aberration at the screen edges (fraction of the screen). */
  aberration: 0.006,
  vignette: 0.55,
  grain: 0.045,
} as const;

/** Quality tiers. The renderer steps down a tier if frames stay slow. */
export const QUALITY = [
  { name: "low", canvasScale: 0.5, detail: 0.45, particles: 0.35, bloomScale: 0.35 },
  { name: "medium", canvasScale: 0.6, detail: 0.7, particles: 0.65, bloomScale: 0.5 },
  { name: "high", canvasScale: 0.75, detail: 1, particles: 1, bloomScale: 0.5 },
] as const;
/** Step down a tier when the average frame time stays above this (ms). */
export const SLOW_FRAME_MS = 24;

/** Accent colour at t. Writes into `out`. */
export function stageColor(t: number, out: [number, number, number]) {
  const stops = STRUCTURE.stageColors;
  const x = Math.min(1, Math.max(0, t));
  let i = 1;
  while (i < stops.length - 1 && x > stops[i].at) i++;
  const a = stops[i - 1];
  const b = stops[i];
  const f0 = Math.min(1, Math.max(0, (x - a.at) / (b.at - a.at || 1)));
  const f = f0 * f0 * (3 - 2 * f0);
  for (let k = 0; k < 3; k++) out[k] = a.rgb[k] + (b.rgb[k] - a.rgb[k]) * f;
  return out;
}
