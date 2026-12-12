/**
 * Phase 4 upgrade switches (see TUNING.md). Each feature can be turned off here.
 *  - `low`: still runs on the low quality tier (mobile, or after the stage's PerformanceMonitor
 *    declined). Features that cost frames set this to false.
 *  - `motion`: a motion effect, off under prefers-reduced-motion (the whole 3D story is replaced by
 *    the static page there anyway; this also covers the case where the preference changes mid-visit).
 */
import { journey } from "./store";

export const UPGRADES = {
  /** C: procedural sound bed synced to progress (SOUND OFF stays the default). */
  sound: { enabled: true, low: true, motion: false },
  /** F: the header CTA changes copy and colour with the chapter. */
  contextualCta: { enabled: true, low: true, motion: false },
  /** F: "Book a shoot" opens a booking drawer over the story instead of leaving it. */
  bookingDrawer: { enabled: true, low: true, motion: false },
  /** F: replay / see the work / book, after the story ends. */
  endState: { enabled: true, low: true, motion: false },
  /** B: magnetic pull, pointer-following glow and press feedback on the main controls. */
  magnetic: { enabled: true, low: false, motion: true },
  /** A: one colour script across the chapters (vignette and 3D background grade). */
  colourScript: { enabled: true, low: false, motion: false },
  /** E: a soft pulse when the black hole's polygon core forms. */
  horizonPulse: { enabled: true, low: true, motion: true },
  /** E: an iris opens Drop out of the black hole's centre. */
  irisWipe: { enabled: true, low: true, motion: true },
  /** B: press and hold during the fall to slow time. */
  bulletTime: { enabled: true, low: true, motion: true },
  /** B: type "rim" (or long-press the logo) to flip the binary palette. */
  easterEgg: { enabled: true, low: true, motion: false },
  /** B: keyboard chapter shortcuts ([ and ], or , and .). */
  shortcuts: { enabled: true, low: true, motion: false },
  /** B: device tilt steers the camera parallax on phones and tablets. */
  tilt: { enabled: true, low: true, motion: true },
  /** D: the 3D stage keeps breathing (drift, light) at a low frame rate while the scroll rests. */
  idleLife: { enabled: true, low: false, motion: true },
} as const;

export type Upgrade = keyof typeof UPGRADES;

let reduced: MediaQueryList | null = null;

export function upgradeOn(name: Upgrade) {
  const u = UPGRADES[name];
  if (!u.enabled) return false;
  if (!u.low && journey.quality === "low") return false;
  if (u.motion && typeof window !== "undefined") {
    reduced ??= window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return false;
  }
  return true;
}
