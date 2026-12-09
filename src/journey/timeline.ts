/**
 * Master timeline. Every visual in the journey is a pure function of the
 * damped scroll progress `p ∈ [0, 1]`. Ranges here are the single source of
 * truth (mirrored in DESIGN.md §3).
 */
import { smooth, windowed } from "./math";

export type SceneId = "moment" | "craft" | "transform" | "live" | "contact";

export const SCENES: { id: SceneId; index: number; label: string; start: number; end: number; anchor: number }[] = [
  { id: "moment", index: 1, label: "Moment", start: 0.0, end: 0.16, anchor: 0.0 },
  { id: "craft", index: 2, label: "Craft", start: 0.14, end: 0.46, anchor: 0.205 },
  { id: "transform", index: 3, label: "Transform", start: 0.44, end: 0.68, anchor: 0.5 },
  { id: "live", index: 4, label: "Live", start: 0.66, end: 0.9, anchor: 0.82 },
  { id: "contact", index: 5, label: "Contact", start: 0.88, end: 1.0, anchor: 1.0 },
];

/** Scene 02 sub-beats. */
export const BEATS = {
  entry: [0.14, 0.19],
  assemble: [0.19, 0.27],
  transitions: [0.27, 0.33],
  audio: [0.3, 0.35],
  captions: [0.33, 0.39],
  grade: [0.38, 0.43],
  lock: [0.42, 0.46],
} as const;

export const BEAT_LABELS: { label: string; range: readonly [number, number] }[] = [
  { label: "02.1  Assemble", range: BEATS.assemble },
  { label: "02.2  Transitions", range: BEATS.transitions },
  { label: "02.3  Sound", range: [0.315, 0.35] },
  { label: "02.4  Captions", range: BEATS.captions },
  { label: "02.5  Colour", range: BEATS.grade },
  { label: "02.6  Lock", range: BEATS.lock },
];

/**
 * Scene 03 / 04 events. The divider appears at the centre (appear), swings to
 * the right edge so the whole frame shows the raw clip (toEdge), then sweeps
 * right → left across the whole screen (sweep). Payoff: a sharp diagonal
 * streak, then a soft ring pulse.
 */
export const SPLIT = {
  appear: [0.462, 0.478],
  toEdge: [0.485, 0.5],
  sweep: [0.5, 0.6],
  payoff: [0.6, 0.655],
  streak: [0.6, 0.624],
  ring: [0.618, 0.656],
  toPhone: [0.64, 0.72],
} as const;

/** Divider position driven by scroll (1 = all raw, 0 = all edited). */
export function splitAt(p: number) {
  if (p < SPLIT.toEdge[0]) return p < SPLIT.appear[0] - 0.02 ? 1 : 0.5;
  if (p < SPLIT.sweep[0]) return 0.5 + 0.5 * smooth(p, SPLIT.toEdge[0], SPLIT.toEdge[1]);
  return 1 - smooth(p, SPLIT.sweep[0], SPLIT.sweep[1]);
}

/**
 * Effect chips light one at a time as the divider passes the matching change
 * (divider x, right → left): cuts and punch-in early, captions as it crosses
 * the caption line at the centre, the colour grade last as the full frame turns.
 */
export const CHIP_AT = [0.8, 0.66, 0.5, 0.14] as const;

/**
 * Scroll → progress time warp. Scene 03 (the payoff) gets a bigger share of
 * the scroll than the other scenes, so it holds longest. Knots are
 * [scroll fraction, p]; everything else in this file stays in p.
 */
const WARP: [number, number][] = [
  [0, 0],
  [0.345, 0.46],
  [0.745, 0.66],
  [1, 1],
];
function piecewise(x: number, from: 0 | 1) {
  const to = (1 - from) as 0 | 1;
  for (let i = 1; i < WARP.length; i++) {
    const a = WARP[i - 1];
    const b = WARP[i];
    if (x <= b[from] || i === WARP.length - 1) {
      const t = Math.min(1, Math.max(0, (x - a[from]) / (b[from] - a[from])));
      return a[to] + (b[to] - a[to]) * t;
    }
  }
  return x;
}
/** Scroll fraction (0..1 of the spacer) → journey progress p. */
export const scrollToP = (s: number) => piecewise(s, 0);
/** Journey progress p → scroll fraction. */
export const pToScroll = (p: number) => piecewise(p, 1);

/** Scene 01 opening (seconds after the loader hides): lights come on one by one. */
export const INTRO = {
  length: 2.9,
  rim: [0.0, 0.5],
  key: [0.35, 0.95],
  ring: [0.85, 1.25],
  beam: [1.0, 1.6],
  screen: [1.45, 2.05],
} as const;
// `form`: the monitor hands over to the complete phone (body, status bar, app UI) in one short
// crossfade at the very start of the move, so every phone frame shows a real phone.
export const PHONE = { form: [0.638, 0.652], appear: [0.638, 0.652], turnOut: [0.645, 0.7], settle: [0.7, 0.8], ready: [0.8, 0.865], exit: [0.9, 0.97] } as const;

/**
 * Scene 01 → 02 hand-off, one continuous shot (no cut, no flash): the studio
 * fades away, the camera eases back, and the clip glides into the editor's
 * preview monitor while the editing room assembles around it.
 */
export const HANDOFF = {
  studioOut: [0.085, 0.14],
  travel: [0.085, 0.175],
  roomIn: [0.105, 0.17],
  /** The filming phone fades away as the clip lifts off it… */
  phoneOut: [0.088, 0.128],
  /** …and the editor's preview monitor frame forms around the clip. */
  monitorIn: [0.1, 0.14],
} as const;
export const OUTRO = { dim: [0.88, 0.97] } as const;

/** Sample-edit timeline (seconds), identical to scripts/build-assets.sh. */
export const CLIP = {
  length: 8,
  cuts: [2.4, 3.6, 5.6, 6.6],
  broll: [
    [2.4, 3.6],
    [5.6, 6.6],
  ],
  captions: [
    { start: 0.25, end: 2.3, words: ["FESTIVAL", "NIGHT"] },
    { start: 2.55, end: 5.45, words: ["HANDS", "IN", "THE", "AIR"] },
    { start: 5.75, end: 7.85, words: ["WHAT", "A", "NIGHT"] },
  ],
} as const;

export function sceneAt(p: number) {
  // The scene whose core (non-overlap) range contains p.
  for (let i = SCENES.length - 1; i >= 0; i--) {
    const s = SCENES[i];
    const coreStart = i === 0 ? 0 : (s.start + SCENES[i - 1].end) / 2;
    if (p >= coreStart) return s;
  }
  return SCENES[0];
}

/**
 * Visibility of each scene's DOM copy block (shared by SceneCopy and the camera
 * framing offset, so the subject always moves aside for the text).
 */
export const COPY_VIS = {
  moment: (p: number) => 1 - smooth(p, 0.035, 0.075),
  craft: (p: number) => windowed(p, 0.195, 0.27, 0.015, 0.02),
  transform: (p: number) => windowed(p, 0.475, 0.63, 0.02, 0.025),
  live: (p: number) => windowed(p, 0.72, 0.9, 0.025, 0.03),
};

/** 0..1: how much a side/bottom copy block is on screen at p. */
export const copyWeight = (p: number) =>
  Math.max(COPY_VIS.moment(p), COPY_VIS.craft(p), COPY_VIS.transform(p), COPY_VIS.live(p));
