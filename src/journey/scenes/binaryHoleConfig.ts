/**
 * Tuning for the binary black hole (Craft, "Event horizon").
 *
 * Every stage is a window of `t`, the hole's own 0 → 1 progress (the HUD's percentage;
 * BINARY_HOLE.run in timeline.ts maps the story scroll onto it). Nothing here depends on
 * wall-clock time, so scrolling backwards plays the whole fall in reverse.
 *
 *   0 ──decode──▶ 0.42                           imagery dissolves into 0s and 1s (centre first)
 *   0 ─────────────fall─────────────▶ 0.9        accelerating fall, tunnel warp
 *   0.02 glints 0.14                             out of the dark: scattered lights first …
 *     0.06 ─lattice─▶ 0.3                        … then the straight girder lattice fades in
 *     0.04 ──────────structure──────────▶ 0.94   girder tunnel lines the screen edges
 *   colour (colourStops): white ▶ red + teal ▶ vivid green + yellow ▶ pink + blue finale
 *                         0.7 ──twist──▶ 0.9     the straight lattice starts to spiral, camera rolls
 *                        0.7 ─polygon─▶ 0.86     core circle → hexagon, modules 4 → 6 sides,
 *                                                beams thin into glass rods, a web of glass triangles
 *                         0.72 ──rings──▶ 0.93   endless nested polygon layers inside the core
 *                                 0.8 violet 0.88
 *                                  0.84 swallow 0.92  binary is drawn into the polygon core
 *                                    0.89 through 0.94 flash as we pass through
 *                                     0.91 emerge 0.97 the next frame zooms out of the centre
 *                                      0.92 rebuild 0.995 binary resolves into the finished frame
 */
export const HOLE_STAGES = {
  decode: [0.0, 0.42],
  fall: [0.0, 0.9],
  pull: [0.1, 0.4], // gravity (swirl + inward pull) ramps in; it lets go while passing through
  shards: [0.14, 0.6], // glass panes flash in this window
  fold: [0.22, 0.62], // spiral of mirrored copies in this window
  structure: [0.04, 0.94],
  glints: [0.02, 0.14],
  lattice: [0.06, 0.3],
  twist: [0.7, 0.9],
  polygon: [0.7, 0.86],
  rings: [0.72, 0.93],
  violet: [0.8, 0.88],
  swallow: [0.84, 0.92],
  through: [0.89, 0.94],
  emerge: [0.91, 0.97],
  rebuild: [0.92, 0.995],
} as const;

/** HUD status labels (shown while t is below `until`). */
export const HOLE_PHASES = [
  { until: 0.16, label: "Decoding frame" },
  { until: 0.42, label: "Breaking into binary" },
  { until: 0.6, label: "Event horizon" },
  { until: HOLE_STAGES.violet[0], label: "Deep field" },
  { until: HOLE_STAGES.emerge[0], label: "Crossing over" },
  { until: 0.97, label: "Rebuilding the cut" },
  { until: Infinity, label: "Cut ready" },
];

type RGB = readonly [number, number, number];

export const HOLE_CONFIG = {
  colors: {
    /** Binary glyph tint by depth (black hole shader): outer → middle → deep, violet in the morph. */
    outer: [1.0, 0.3, 0.32] as RGB, // red
    middle: [0.2, 0.95, 0.85] as RGB, // teal
    deep: [0.4, 1.0, 0.35] as RGB, // vivid green
    violet: [1.0, 0.38, 0.82] as RGB, // the pink finale
    flash: [1.0, 0.94, 1.0] as RGB,
    dissolveEdge: [1.0, 0.72, 0.55] as RGB,
  },
  fall: {
    /** Camera roll (radians) reached by the end of the twist stage (none before it). */
    roll: 0.9,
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
  flash: 1.0,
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
  /**
   * Twist per module ahead of the camera (radians): almost none in the straight lattice,
   * ramping to `twistFinale` over HOLE_STAGES.twist, so the tunnel ends in a spiral.
   */
  twistPerModule: 0.004,
  twistFinale: 0.16,
  /** Clear core (fraction of vh) while the lattice runs straight: it recedes to a vanishing point. */
  latticeCore: 0.1,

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
  panels: 8,
  greebles: 18,
  glowCubes: 6,
  /** Depth girders at the lattice joints (per ring), so the walls read as cubic cells. */
  latticeGirders: 8,
  /** Clusters of small glowing cubes at the joints, and cubes per cluster (min–max). */
  glintClusters: 7,
  glintsPerCluster: [3, 6] as readonly [number, number],
  /** Thin glass diagonals between modules; they fade in with the polygon stage. */
  geodesic: 16,
  /** Glass chords across each frame's corners: with the struts they make a web of triangles. */
  webChords: 6,

  /** Beam cross-section (world units). */
  beamWidth: 0.2,
  beamDepth: 0.26,
  /** Metal beams thin to this fraction of their width as the polygon stage completes. */
  glassRodScale: 0.5,

  /** Drifting particles (points) through the tunnel and core. */
  particles: 700,

  /**
   * Emissive colours and bloom by t (eased between stops), after the reference: white/grey
   * metal ▶ red with teal ▶ vivid green with yellow sparks ▶ pink with blue in the finale.
   * `rgb` is the main accent; `rgb2` the second tone (about half the glint cubes, some strips).
   */
  colourStops: [
    { at: 0.0, rgb: [0.86, 0.9, 1.0] as RGB, rgb2: [0.7, 0.8, 1.0] as RGB, bloom: 0.8 },
    { at: 0.14, rgb: [0.9, 0.92, 1.0] as RGB, rgb2: [0.75, 0.85, 1.0] as RGB, bloom: 0.85 },
    { at: 0.26, rgb: [1.0, 0.16, 0.2] as RGB, rgb2: [0.1, 0.95, 0.82] as RGB, bloom: 1 },
    { at: 0.42, rgb: [1.0, 0.2, 0.24] as RGB, rgb2: [0.12, 1.0, 0.85] as RGB, bloom: 1 },
    { at: 0.54, rgb: [0.25, 1.0, 0.35] as RGB, rgb2: [1.0, 0.92, 0.2] as RGB, bloom: 0.85 },
    { at: 0.72, rgb: [0.3, 1.0, 0.45] as RGB, rgb2: [0.95, 1.0, 0.3] as RGB, bloom: 0.85 },
    { at: HOLE_STAGES.violet[0], rgb: [0.9, 0.24, 0.62] as RGB, rgb2: [0.35, 0.6, 1.0] as RGB, bloom: 0.7 },
    { at: 1.0, rgb: [1.0, 0.55, 0.9] as RGB, rgb2: [0.55, 0.72, 1.0] as RGB, bloom: 0.8 },
  ],
  /** Metal body base colour (kept dark) and how much the accent light reflects off it. */
  metal: [0.06, 0.064, 0.078] as RGB,
  accentReflection: 0.55,
  /** Emissive gains. */
  stripGain: 1.1,
  edgeGain: 0.35,
  glowGain: 2.0,
  /** Fog density toward the far end. */
  fog: 0.045,

  /* ── Realism ── */
  /** Glow cubes light the beams around them in their own colour (0 = off). */
  spill: 0.9,
  /** Streaky, stretched-pixel surfaces on the beams (0 = clean metal). */
  streak: 1,
  /** Procedural coloured reflections (0 = off). */
  env: 0.9,
  /** Brightness of the thin glass rods and their edges. */
  glassGain: 0.4,
} as const;

/**
 * Coloured haze: the fog blends toward the stage colour instead of just darkening, so the whole
 * space glows with it (strongest in the calm green stage). Amount by t, eased between stops.
 */
export const HAZE = [
  { at: 0.0, amount: 0.0 },
  { at: 0.2, amount: 0.03 },
  { at: 0.42, amount: 0.1 },
  { at: 0.56, amount: 0.2 }, // green: the space is lit green
  { at: 0.72, amount: 0.18 },
  { at: 0.86, amount: 0.24 }, // pink
  { at: 1.0, amount: 0.1 },
] as const;

export const POST = {
  bloom: { strength: 0.7, radius: 0.5, threshold: 0.55 },
  /** Chromatic aberration at the screen edges (fraction of the screen). */
  aberration: 0.0035,
  vignette: 0.55,
  grain: 0.045,
  /** Prismatic rainbow halo + stronger edge dispersion, ramps in while falling. */
  dispersion: 0.55,
  /** Anamorphic streaks off the brightest lights. */
  flare: 0.6,
  /** Radial zoom blur toward the core (scaled by fall and scroll velocity). */
  motionBlur: 0.1,
  /** Stage colour grade (tint in the shadows, subtle tint overall). */
  grade: 0.55,
  /** The big rainbow ring around the frame: radius and width (fraction of vh from the centre), strength. */
  rainbow: { radius: 0.47, width: 0.1, strength: 1.3 },
  /** White-out while passing through the centre (0–1 at its peak). Kept below full white (SAFETY). */
  whiteOut: 0.6,
} as const;

/**
 * Photosensitivity guard (WCAG 2.3.1: no more than 3 flashes in any second, whatever the scroll does).
 * Measured with scripts/flash-check.mjs + scripts/flash-analyse.py.
 *  - The pass-through white-out and flash play as a timed envelope once the scroll crosses them,
 *    at most once per `refractory` seconds, so a fast scroll or a scrub cannot strobe them.
 *    Parking the scroll inside the window still shows them (rate-limited by flashRise / flashFall).
 *  - When the tunnel races (fast scroll), pieces close to the camera dim and the bloom eases off, so
 *    big bright lights whipping past cannot pulse the whole frame.
 *  - During nav travel (Book a shoot, Skip story, chapter jumps) the flashes are held at 0.
 */
export const SAFETY = {
  /** Envelope (seconds): attack, hold, release; and the minimum gap before it can fire again. */
  attack: 0.14,
  hold: 0.08,
  release: 0.5,
  refractory: 1.2,
  /** Rate limit (full scale per second) when the scroll is parked inside the window. */
  flashRise: 2.2,
  flashFall: 1.6,
  /** Tunnel speed (modules per second) where the near-camera dimming starts and is full. */
  speedCalm: 5,
  speedFast: 16,
  /** Distance (world units) over which pieces in front of the camera dim at full speed, and how much. */
  nearFade: 4.5,
  nearDim: 0.85,
  /** Bloom kept at full speed (fraction). */
  fastBloom: 0.5,
} as const;

/**
 * The black hole has its own WebGL renderer. It exists only near its window: mounted this far (in
 * master p) before BINARY_HOLE.zoom starts, unmounted (renderer and context released) once p
 * leaves the band widened by `hysteresis`. Mounting also starts compiling its shaders off the main
 * thread, so the dive does not hitch.
 */
export const HOLE_MOUNT = { before: 0.05, after: 0.05, hysteresis: 0.01 } as const;

/**
 * Phase 4E/B (upgrades.ts flags horizonPulse, bulletTime, easterEgg).
 *  - HORIZON: when the polygon core finishes forming, the centre glow swells once (timed, not
 *    scroll-driven, at most once per `refractory` s) and the frame leans in by `zoom`. The glow sits in
 *    the small core, so the whole-frame luminance change stays far below a flash.
 *  - LENS: dispersion follows scroll speed (`calm` at rest, `fast` at full speed), like the zoom blur.
 *  - BULLET_TIME: press and hold during the fall: the story and the hole's clock slow to `scale`
 *    (eased at `ease` per second), the zoom blur and centre glow rise. Touch must hold still for
 *    `touchHoldMs` first, so a scroll gesture never triggers it.
 *  - EASTER_EGG: type `word`, or tap the hole `taps` times within `tapMs`, to swap the palette.
 */
export const HORIZON = { pulse: 1.2, zoom: 0.02, attack: 0.12, release: 0.9, refractory: 1.5 } as const;
export const LENS = { calm: 0.75, fast: 1.6 } as const;
export const BULLET_TIME = { scale: 0.18, ease: 5, touchHoldMs: 260, blur: 0.12, glow: 0.6 } as const;
export const EASTER_EGG = { word: "rim", taps: 3, tapMs: 650 } as const;

/** Quality tiers. The renderer steps down a tier if frames stay slow. Flags: 1 = on, 0 = off. */
export const QUALITY = [
  { name: "low", canvasScale: 0.5, detail: 0.45, particles: 0.35, rings: 10, spill: 0, env: 0, flare: 0, blur: 0 },
  { name: "medium", canvasScale: 0.6, detail: 0.7, particles: 0.65, rings: 14, spill: 1, env: 0, flare: 0, blur: 1 },
  { name: "high", canvasScale: 0.75, detail: 1, particles: 1, rings: 18, spill: 1, env: 1, flare: 1, blur: 1 },
] as const;
/** Step down a tier when the average frame time stays above this (ms). */
export const SLOW_FRAME_MS = 24;

/**
 * The polygon ending: the core turns from a circle into a polygon, the modules follow,
 * and nested polygon rings repeat inside the core at a constant scale ratio
 * (a never-ending, Droste-like zoom), pooled and recycled to the far end.
 */
export const POLYGON = {
  /** Sides of the core and modules at the end of the polygon stage (from 4 for the modules). */
  sides: 6,
  /** Successive rings are this much smaller on screen. */
  ringScaleRatio: 0.82,
  /** Each ring turns a little further. */
  twistPerRing: 0.09,
  /** Pooled rings (max visible). Lower on weak GPUs via QUALITY.rings. */
  maxVisibleRings: 18,
  /** Rings passed per module travelled. */
  ringsPerModule: 1.6,
  /** World radius of a ring (screen size is set by the core radius). */
  ringRadius: 2,
  /** Rings fade out over this many layers at the far end. */
  farFade: 5,
  /** Glow at the far centre: a hot, stage-coloured light so it reads as endless, not a dead end. */
  centreGlow: 0.5,
} as const;

/** Haze amount at t, eased between the HAZE stops. */
export function hazeAt(t: number) {
  const x = Math.min(1, Math.max(0, t));
  let i = 1;
  while (i < HAZE.length - 1 && x > HAZE[i].at) i++;
  const a = HAZE[i - 1];
  const b = HAZE[i];
  const f0 = Math.min(1, Math.max(0, (x - a.at) / (b.at - a.at || 1)));
  const f = f0 * f0 * (3 - 2 * f0);
  return a.amount + (b.amount - a.amount) * f;
}

/** Accent colours (main and second tone) at t, eased between colour stops; returns the bloom multiplier. */
export function stageColor(t: number, out: [number, number, number], out2?: [number, number, number]) {
  const stops = STRUCTURE.colourStops;
  const x = Math.min(1, Math.max(0, t));
  let i = 1;
  while (i < stops.length - 1 && x > stops[i].at) i++;
  const a = stops[i - 1];
  const b = stops[i];
  const f0 = Math.min(1, Math.max(0, (x - a.at) / (b.at - a.at || 1)));
  const f = f0 * f0 * (3 - 2 * f0);
  for (let k = 0; k < 3; k++) {
    out[k] = a.rgb[k] + (b.rgb[k] - a.rgb[k]) * f;
    if (out2) out2[k] = a.rgb2[k] + (b.rgb2[k] - a.rgb2[k]) * f;
  }
  return a.bloom + (b.bloom - a.bloom) * f;
}
