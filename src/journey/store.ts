/**
 * Journey store: a plain mutable object, never React state. Scroll writes
 * `target`; the canvas damps it into `current` every frame and notifies DOM
 * subscribers, which write styles directly. Nothing re-renders per tick.
 */
import type Lenis from "lenis";
import { CHAPTER_SCROLL_DURATION } from "@/src/components/motion/scrollSettings";
import { INTRO, pToScroll } from "./timeline";

export type Tier = "desktop" | "tablet" | "mobile";

type Listener = (p: number) => void;

export const journey = {
  target: 0,
  current: 0,
  /** Snap current to target on the next frame (used by ?p= and anchor jumps on load). */
  snap: false,
  tier: "desktop" as Tier,
  /** Quality tier for Phase 4 upgrades: low on phones or once the stage's frame rate declined. */
  quality: "high" as "high" | "low",
  /** Set when the stage's PerformanceMonitor declined (sticky for the visit). */
  declined: false,
  /** Manual divider position in scene 03 (null = follow scroll). */
  splitOverride: null as number | null,
  splitWeight: 0,
  dragging: false,
  lenis: null as Lenis | null,
  /** Spacer scroll range in px: [start, end]. */
  range: [0, 1] as [number, number],
  canvasReady: false,
  /** Lenis scroll velocity (px per frame), for the lens-breathing response. */
  velocity: 0,
  /** Debug: viewport heights the scroll target is ahead of the story (set by SmoothScroll). */
  scrollLead: () => 0,
  /** performance.now() of the last idle-life frame (Rig.tsx); the stage's quality monitor ignores
   *  declines measured around them, since they run at a deliberately low rate. */
  lastIdleFrame: -1e9,
  /** Story clock rate: 1 normally; bullet time in the black hole slows it (BULLET_TIME). */
  timeScale: 1,
  /** Easter egg: the black hole's two palette colours swapped. */
  paletteFlip: false,
  /** performance.now() until which a nav jump may move p faster than the reading pace. */
  travelUntil: 0,
  /** Freeze video at a fixed time (deterministic screenshots). */
  freeze: false,
  /** performance.now() when the opening sequence started (-1 = not yet). */
  introStart: -1,
  /** Request a canvas frame (set by the canvas once mounted). */
  invalidate: () => {},
  listeners: new Set<Listener>(),
};

export function setTarget(p: number) {
  journey.target = p;
  journey.invalidate();
  // Before the canvas runs its own damping loop, keep DOM in step with scroll.
  if (!journey.canvasReady) {
    journey.current = p;
    emit(p);
  }
}

export function emit(p: number) {
  journey.listeners.forEach((fn) => fn(p));
}

export function subscribe(fn: Listener) {
  journey.listeners.add(fn);
  fn(journey.current);
  return () => {
    journey.listeners.delete(fn);
  };
}

/** Scroll position (px) for a given progress (through the scene-03 time warp). */
export function progressToScroll(p: number) {
  const [a, b] = journey.range;
  return a + pToScroll(p) * (b - a);
}

/** Start the scene-01 opening (lights, screen power-on, headline reveal). Idempotent. */
export function startIntro() {
  if (journey.introStart >= 0) return;
  journey.introStart = performance.now();
  document.documentElement.classList.add("intro-go");
  journey.invalidate();
}

/** Seconds into the opening, capped at its length (frozen QA frames: done). */
export function introTime() {
  if (journey.freeze) return INTRO.length;
  if (journey.introStart < 0) return 0;
  return Math.min(INTRO.length, (performance.now() - journey.introStart) / 1000);
}

/** Let p skip the reading-pace limit while a nav jump scrolls. */
export function allowTravel() {
  journey.travelUntil = performance.now() + CHAPTER_SCROLL_DURATION * 1000 + 900;
}

/** Smoothly travel to a progress value (nav anchors). */
export function goTo(p: number, opts: { immediate?: boolean } = {}) {
  const y = p >= 1 ? progressToScroll(1) + 1 : progressToScroll(p);
  const lenis = journey.lenis;
  if (!opts.immediate) allowTravel();
  if (lenis) {
    lenis.scrollTo(y, {
      duration: opts.immediate ? 0 : CHAPTER_SCROLL_DURATION,
      immediate: opts.immediate,
      easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    });
  } else {
    window.scrollTo({ top: y, behavior: opts.immediate ? "auto" : "smooth" });
  }
}
