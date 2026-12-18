/**
 * Master timeline for the "Fifteen Minutes" story.
 * Every visual is a pure function of the damped scroll progress `p ∈ [0, 1]`.
 */
import { clamp, lerp, ramp, smooth, windowed } from "./math";
import { BINARY_HOLE, BINARY_HOLE_WEIGHT, BINARY_TRANSITION_ENABLED } from "./backups/binary-transition/timeline";

export const STORY_FRAME_SCALE = 0.75;
/** Portrait phones get a wider frame so the Arrive photo fills more of the narrow screen. */
export const STORY_FRAME_SCALE_PHONE = 0.92;
export const storyFrameScale = (width: number, height: number) =>
  width < 768 && height > width ? STORY_FRAME_SCALE_PHONE : STORY_FRAME_SCALE;
export const STORY_FRAME_RADIUS = 16;

export const storyFrameExpansion = (p: number) => smooth(p, 0.151, 0.181);

/**
 * Opacity of the 3D stage (the R3F canvas) at p: hidden through the booking, arrival and laptop
 * editor, in for the Craft workspace, out while the phone is handed over, dimmed at the end.
 * The canvas skips rendering (and the clip pauses) whenever this is ~0.
 */
export function stageOpacity(p: number) {
  const enter = smooth(p, 0.419, 0.54);
  const dim = smooth(p, 0.9, 0.995);
  return enter * (1 - 0.8 * dim) * (1 - windowed(p, PHONE_TO_HAND_START, 0.88, 0.011, 0.016));
}
export const STAGE_HIDDEN = 0.002;

/** Every stage's opaque panel (Scene09EveryStage) fully covers the 3D stage between these points:
 *  nothing under it is drawn, so the canvas skips rendering there. */
export const STAGE_COVERED = [0.867, 0.984] as const; // DROP_END + 0.002 .. just before the panel fades
export const stageCovered = (p: number) => p >= STAGE_COVERED[0] && p <= STAGE_COVERED[1];

/**
 * Craft afterglow: the black hole's finale pink and blue linger as a soft backdrop behind the
 * filmstrip while the 3D stage fades in (it used to be a lone clip on near-black for p 0.43-0.6).
 * `fadeIn` / `fadeOut`: master p. `strength`: peak opacity. `drift`: horizontal travel, % of width.
 */
export const CRAFT_AFTERGLOW = { fadeIn: [0.345, 0.372], fadeOut: [0.53, 0.6], strength: 0.55, drift: 6 } as const;

export function craftAfterglow(p: number) {
  return smooth(p, CRAFT_AFTERGLOW.fadeIn[0], CRAFT_AFTERGLOW.fadeIn[1]) * (1 - smooth(p, CRAFT_AFTERGLOW.fadeOut[0], CRAFT_AFTERGLOW.fadeOut[1]));
}

export const EDIT_HANDOFF_START = 0.349;
export const EDIT_HANDOFF_END = 0.427;
const TRANSFORM_START = 0.54;
export const FILM_TRANSFER_START = 0.404;
export const FILM_TRANSFER_LAND = 0.544;
export const FILM_TRANSFER_END = 0.568;

// Keep the existing scene cues while shortening the former workspace stretch to a brief dissolve.
const TRANSFORM_BRIDGE = 0.007;

export const EDITOR_PHOTO_LANDING = 0.236;
export const EDITOR_VIDEO_ENTER = 0.244;

export const PHONE_TO_HAND_START = 0.647;
export const PHONE_TO_HAND_END = 0.674;
export const DROP_DELIVERED = 0.695;
/**
 * The Drop hands straight over to Every stage (the Ripple scene was removed). The posted phone
 * holds through DROP_HOLD, a stretch that takes almost no scroll, then crossfades into Every
 * stage between STAGE_IN and DROP_END.
 */
export const DROP_HOLD = [0.776, 0.853] as const;
export const STAGE_IN = DROP_HOLD[1];
export const DROP_END = 0.865;

export type SceneId =
  | "call"
  | "arrive"
  | "moment"
  | "handoff"
  | "transform"
  | "drop"
  | "stage"
  | "contact";

export type ChapterId = "call" | "arrive" | "moment" | "craft" | "drop" | "proof" | "contact";

/** 7 chapters in the top navigation bar (Handoff merges into Craft; Every Stage is Proof). */
export const CHAPTERS: { id: ChapterId; index: number; label: string; start: number; end: number; anchor: number }[] = [
  { id: "call", index: 1, label: "Call", start: 0.0, end: 0.09, anchor: 0.0 },
  { id: "arrive", index: 2, label: "Arrive", start: 0.09, end: 0.18, anchor: 0.141 },
  { id: "moment", index: 3, label: "Moment", start: 0.18, end: 0.3, anchor: 0.215 },
  { id: "craft", index: 4, label: "Craft", start: 0.3, end: 0.64, anchor: 0.39 },
  { id: "drop", index: 5, label: "Drop", start: 0.64, end: STAGE_IN, anchor: 0.68 },
  { id: "proof", index: 6, label: "Proof", start: STAGE_IN, end: 0.97, anchor: 0.88 },
  { id: "contact", index: 7, label: "Book", start: 0.97, end: 1.0, anchor: 1.0 },
];

/** Story scenes in master progress, with the original scene numbers retained. */
export const STORY_SCENES: { id: SceneId; index: number; label: string; start: number; end: number }[] = [
  { id: "call", index: 1, label: "The call", start: 0.0, end: 0.09 },
  { id: "arrive", index: 2, label: "The arrival", start: 0.09, end: 0.18 },
  { id: "moment", index: 3, label: "The moment", start: 0.18, end: 0.3 },
  { id: "handoff", index: 4, label: "The handoff", start: 0.3, end: TRANSFORM_START },
  { id: "transform", index: 6, label: "The transform", start: TRANSFORM_START, end: 0.64 },
  { id: "drop", index: 7, label: "The drop", start: 0.64, end: STAGE_IN },
  { id: "stage", index: 9, label: "Every stage", start: STAGE_IN, end: 0.97 },
  { id: "contact", index: 10, label: "Your turn", start: 0.97, end: 1.0 },
];

/** Backwards-compatible alias used by Journey.tsx anchors. */
export const SCENES = CHAPTERS;

export function chapterAt(p: number) {
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    if (p >= CHAPTERS[i].start) return CHAPTERS[i];
  }
  return CHAPTERS[0];
}

export const sceneAt = chapterAt;

/**
 * Maps master scroll progress `p ∈ [0, 1]` to the 3D stage's internal
 * timeline `sp ∈ [0, 1]` so the 3D filming phone, workspace, split screen, and
 * delivery phone align seamlessly with the new story chapters.
 */
const STAGE_MAP: [number, number][] = [
  [0.0, 0.0], // 01 Call (3D studio idle behind the ReelsInMinute app preview)
  [0.09, 0.0], // 02 Arrive (3D studio idle behind kit flat-lay)
  [0.18, 0.0], // 03 Moment starts
  [0.3, 0.085], // 03 → 04 Handoff begins (phone lifts off)
  [EDIT_HANDOFF_END, 0.455], // The filmstrip reaches the comparison pose during the dissolve
  [TRANSFORM_START, 0.455], // 06 Transform begins (split screen)
  [0.64, 0.645], // 07 Drop begins (phone turns in)
  [0.87, 0.96], // 09 Every stage (dimmed backdrop)
  [0.97, 0.98], // 10 Your turn
  [1.0, 1.0],
];

export function stageP(p: number): number {
  const x = clamp(p, 0, 1);
  for (let i = 1; i < STAGE_MAP.length; i++) {
    const [p0, s0] = STAGE_MAP[i - 1];
    const [p1, s1] = STAGE_MAP[i];
    if (x <= p1 || i === STAGE_MAP.length - 1) {
      const t = (x - p0) / (p1 - p0 || 1);
      return s0 + (s1 - s0) * t;
    }
  }
  return x;
}

/**
 * RIM Clock HUD state as a pure function of master scroll `p`.
 * - Scenes 01–02: time of day (Tue 4:12 PM -> Sat 7:40 PM)
 * - Scenes 03–07: red countdown timer from 00:00 -> 14:12
 * - Scene 09: ∞ REPEAT
 * - Scene 10: 00:00 YOUR MOMENT (blinking)
 */
export type ClockMode = "tod" | "running" | "delivered" | "repeat" | "reset";

export function rimClockAt(p: number): {
  mode: ClockMode;
  time: string;
  sub: string;
  live: boolean;
} {
  if (p < 0.09) {
    return { mode: "tod", time: "4:12", sub: "TUE · PM", live: false };
  }
  if (p < 0.18) {
    return { mode: "tod", time: "7:40", sub: "SAT · PM", live: false };
  }
  if (p < 0.245) {
    return { mode: "tod", time: "8:15", sub: "ROLLING", live: true };
  }
  if (p < DROP_DELIVERED) {
    // 00:00 at peak moment (0.245) -> 14:12 at Drop climax (0.695)
    const f = clamp((p - 0.245) / (DROP_DELIVERED - 0.245), 0, 1);
    const totalSec = Math.round(f * (14 * 60 + 12));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");
    let sub = "KEY MOMENT";
    if (BINARY_TRANSITION_ENABLED && p >= BINARY_HOLE.zoom[0] && p < EDIT_HANDOFF_START) sub = "PROCESSING";
    else if (p >= 0.3 && p < 0.37) sub = "HANDOFF";
    else if (p >= 0.37 && p < 0.54) sub = "EDITING LIVE";
    else if (p >= 0.54 && p < 0.64) sub = "RENDERING";
    else if (p >= 0.64) sub = "DROPPING";
    return { mode: "running", time: `${mm}:${ss}`, sub, live: true };
  }
  if (p < STAGE_IN) {
    return { mode: "delivered", time: "14:12", sub: "DELIVERED", live: false };
  }
  if (p < 0.97) {
    return { mode: "repeat", time: "∞", sub: "EVERY STAGE", live: false };
  }
  return { mode: "reset", time: "00:00", sub: "YOUR MOMENT", live: true };
}

/* ── Internal 3D Stage Constants (evaluated in stageP space sp ∈ [0, 1]) ── */

export const BEATS = {
  entry: [0.14, 0.19],
  assemble: [0.19, 0.27],
  transitions: [0.27, 0.33],
  audio: [0.3, 0.35],
  captions: [0.33, 0.39],
  grade: [0.38, 0.43],
  lock: [0.42, 0.46],
} as const;

export const SPLIT = {
  appear: [0.462, 0.478],
  toEdge: [0.485, 0.5],
  sweep: [0.5, 0.6],
  payoff: [0.6, 0.655],
  streak: [0.6, 0.624],
  ring: [0.618, 0.656],
  toPhone: [0.64, 0.72],
} as const;

export function splitAt(sp: number) {
  if (sp < SPLIT.toEdge[0]) return sp < SPLIT.appear[0] - 0.02 ? 1 : 0.5;
  if (sp < SPLIT.sweep[0]) return 0.5 + 0.5 * smooth(sp, SPLIT.toEdge[0], SPLIT.toEdge[1]);
  return 1 - smooth(sp, SPLIT.sweep[0], SPLIT.sweep[1]);
}

export const CHIP_AT = [0.8, 0.66, 0.5, 0.14] as const;

// Scroll weight for stretches of the story: above 1 gives a stretch more scroll
// (the binary black hole); below 1 compresses it (the short bridges over the removed
// Craft workspace and the removed Ripple).
// Shorten the ordinary stretches between the bespoke pacing ranges below.
const BETWEEN_SCENES_SCROLL_WEIGHT = 0.65;
// After the phone lands and the receipt ticks (one beat), the delivery wave, the post and the
// climbing likes play through in a short scroll.
const DROP_AFTER_STEPS: [number, number] = [PHONE_TO_HAND_END + 0.002, DROP_HOLD[0]];
const DROP_AFTER_STEPS_SCROLL_WEIGHT = 0.15;
// The posted phone holds for a short beat before Every stage fades in.
const DROP_HOLD_SCROLL_WEIGHT = 0.05;
const SCROLL_WEIGHTS: [start: number, end: number, weight: number][] = [
  [0, CHAPTERS[0].end, 0.4], // One booking beat leads into Arrival.
  ...(BINARY_TRANSITION_ENABLED
    ? [
      [EDITOR_VIDEO_ENTER, BINARY_HOLE.zoom[0], 0.35],
      [BINARY_HOLE.zoom[0], BINARY_HOLE.run[0], 2],
      [BINARY_HOLE.run[0], EDIT_HANDOFF_START, BINARY_HOLE_WEIGHT],
    ] satisfies [number, number, number][]
    : [
      [EDITOR_VIDEO_ENTER, 0.314, 0.35],
      [0.314, EDIT_HANDOFF_START, 0.12], // Brief dissolve from the editor to the filmstrip.
    ] satisfies [number, number, number][]),
  [EDIT_HANDOFF_END, TRANSFORM_START, TRANSFORM_BRIDGE / (TRANSFORM_START - EDIT_HANDOFF_END)],
  [DROP_AFTER_STEPS[0], DROP_AFTER_STEPS[1], DROP_AFTER_STEPS_SCROLL_WEIGHT],
  [DROP_HOLD[0], DROP_HOLD[1], DROP_HOLD_SCROLL_WEIGHT],
];

/** Knots of the piecewise-linear map from story progress to scroll distance. */
const KNOTS: { p: number; d: number }[] = (() => {
  const knots = [{ p: 0, d: 0 }];
  let p = 0;
  let d = 0;
  for (const [start, end, weight] of SCROLL_WEIGHTS) {
    d += (start - p) * BETWEEN_SCENES_SCROLL_WEIGHT;
    if (start > p) knots.push({ p: start, d });
    d += (end - start) * weight;
    knots.push({ p: end, d });
    p = end;
  }
  knots.push({ p: 1, d: d + (1 - p) * BETWEEN_SCENES_SCROLL_WEIGHT });
  return knots;
})();
const SCROLL_DISTANCE = KNOTS[KNOTS.length - 1].d;

/**
 * Spacer height as a multiple of the base story height. PACE keeps the scroll length per unit of
 * distance it had before the Ripple was removed, so the other scenes scroll exactly as they did
 * and the page is just shorter by the Ripple's stretch.
 */
const PACE = 0.83;
export const JOURNEY_SCROLL_SCALE = SCROLL_DISTANCE * PACE;

export function scrollToP(scroll: number) {
  const d = clamp(scroll, 0, 1) * SCROLL_DISTANCE;
  for (let i = 1; i < KNOTS.length; i++) {
    const a = KNOTS[i - 1];
    const b = KNOTS[i];
    if (d <= b.d || i === KNOTS.length - 1) return clamp(lerp(a.p, b.p, ramp(d, a.d, b.d)));
  }
  return 1;
}

export function pToScroll(progress: number) {
  const p = clamp(progress, 0, 1);
  for (let i = 1; i < KNOTS.length; i++) {
    const a = KNOTS[i - 1];
    const b = KNOTS[i];
    if (p <= b.p || i === KNOTS.length - 1) return clamp(lerp(a.d, b.d, ramp(p, a.p, b.p)) / SCROLL_DISTANCE);
  }
  return 1;
}

export const INTRO = {
  length: 2.2,
  rim: [0.0, 0.45],
  key: [0.3, 0.85],
  ring: [0.75, 1.15],
  beam: [0.9, 1.45],
  screen: [1.3, 1.85],
} as const;

export const PHONE = {
  form: [0.638, 0.652],
  appear: [0.638, 0.652],
  turnOut: [0.645, 0.7],
  settle: [0.7, 0.8],
  ready: [0.8, 0.865],
  exit: [0.9, 0.97],
} as const;

export const HANDOFF = {
  studioOut: [0.085, 0.14],
  travel: [0.085, 0.175],
  roomIn: [0.105, 0.17],
  phoneOut: [0.088, 0.128],
  monitorIn: [0.1, 0.14],
} as const;

export const OUTRO = { dim: [0.88, 0.97] } as const;

export const CLIP = {
  length: 8,
  cuts: [2.4, 3.6, 5.6, 6.6],
  broll: [
    [2.4, 3.6],
    [5.6, 6.6],
  ],
  captions: [
    { start: 0.25, end: 2.3, words: ["PUNE,", "YE SCENE", "DEKHO"] },
    { start: 2.55, end: 5.45, words: ["HANDS", "IN", "THE", "AIR"] },
    { start: 5.75, end: 7.85, words: ["LIVE", "IN", "14 MIN"] },
  ],
} as const;

/** Visibility of each scene's side/overlay DOM copy block (in master `p` space). */
export const COPY_VIS = {
  call: (p: number) => 1 - smooth(p, 0.065, 0.09),
  arrive: (p: number) => windowed(p, 0.092, 0.175, 0.015, 0.015),
  transform: (p: number) => windowed(p, 0.545, 0.635, 0.015, 0.018),
  live: (p: number) => windowed(p, 0.65, 0.755, 0.015, 0.018),
};

/** 0..1: how much a side copy block is on screen (drives camera view offset for 3D scenes 03-07). */
export const copyWeight = (p: number) =>
  Math.max(
    COPY_VIS.transform(p),
    COPY_VIS.live(p),
  );
