/**
 * Colour script: one palette per chapter, so every boundary grades smoothly into the next.
 *  - `glow`: accent light (CTA glow, focus light, vignette edge tint).
 *  - `grade`: the colour the vignette's edges sink into, and the 3D stage's background and fog.
 *  - `cta`: header button copy in that chapter (phones always show "Book a shoot").
 * Transitions blend over `COLOUR_BLEND` of progress either side of each chapter start. See TUNING.md.
 */
import { CHAPTERS, type ChapterId } from "./timeline";

export type Palette = { glow: string; grade: string; cta: string };

export const COLOUR_SCRIPT: Record<ChapterId, Palette> = {
  call: { glow: "#ff5a5f", grade: "#0e0e10", cta: "Book a shoot" }, // tally red on ink: the phone lights up
  arrive: { glow: "#ffb38a", grade: "#120e0d", cta: "Book a shoot" }, // warm venue tungsten
  moment: { glow: "#ff7a9c", grade: "#140c12", cta: "Capture your night" }, // stage magenta
  craft: { glow: "#b48cff", grade: "#0f0d16", cta: "Get your edit" }, // the hole's violet finale
  drop: { glow: "#7fb4ff", grade: "#0c0f15", cta: "Get your reel" }, // phone-screen blue
  proof: { glow: "#ff8aa3", grade: "#130d12", cta: "Be next" }, // the proof wall's rose
  contact: { glow: "#ff5a5f", grade: "#0e0e10", cta: "Book a shoot" }, // back to the brand red
};

export const COLOUR_BLEND = 0.012;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const PALETTES = CHAPTERS.map((c) => ({ start: c.start, glow: rgb(COLOUR_SCRIPT[c.id].glow), grade: rgb(COLOUR_SCRIPT[c.id].grade) }));

/** Writes the blended glow and grade at `p` into `glow` / `grade` (0-255 each); no allocation. */
export function paletteAt(p: number, glow: number[], grade: number[]) {
  let i = 0;
  while (i < PALETTES.length - 1 && p >= PALETTES[i + 1].start) i++;
  // Crossfade over COLOUR_BLEND either side of the nearest chapter start.
  let a = PALETTES[i];
  let b = a;
  let k = 0;
  const next = PALETTES[i + 1];
  if (next && p > next.start - COLOUR_BLEND) {
    b = next;
    k = (p - next.start + COLOUR_BLEND) / (2 * COLOUR_BLEND);
  } else if (i > 0 && p < a.start + COLOUR_BLEND) {
    b = a;
    a = PALETTES[i - 1];
    k = (p - b.start + COLOUR_BLEND) / (2 * COLOUR_BLEND);
  }
  k = k * k * (3 - 2 * k);
  for (let c = 0; c < 3; c++) {
    glow[c] = a.glow[c] + (b.glow[c] - a.glow[c]) * k;
    grade[c] = a.grade[c] + (b.grade[c] - a.grade[c]) * k;
  }
}
