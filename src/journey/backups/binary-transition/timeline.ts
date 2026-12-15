import { lerp, smooth } from "../../math";

// Dormant on the live journey. See README.md to restore the transition.
export const BINARY_TRANSITION_ENABLED = false;

/**
 * Binary black hole at the end of the laptop edit, in master p:
 * the camera dives into the laptop preview, the frame breaks into binary and falls
 * into a black hole, then rebuilds as the finished cut and lifts into the filmstrip.
 */
export const BINARY_HOLE = {
  zoom: [0.314, 0.331],     // camera dives into the laptop's vertical preview
  fadeIn: [0.325, 0.33],    // the shader takes over the preview
  run: [0.329, 0.3465],     // 0 -> 1 through decode, event horizon and rebuild
  fadeOut: [0.3455, 0.3505] // the rebuilt frame hands back to the preview, then the filmstrip
} as const;
export const BINARY_HOLE_WEIGHT = 4.5;

// Timing for a fast scrub from the laptop dive through the rebuilt frame.
export const BINARY_HOLE_PACING = {
  laptopDiveRate: 3.5,
  openingSeconds: 8.7,
  finaleSeconds: 8.7,
  finaleRate: 0.85,
  easeSeconds: 0.7,
} as const;

export function paceBinaryHole(from: number, next: number, seconds: number) {
  const start = BINARY_HOLE.zoom[0];
  const end = BINARY_HOLE.fadeOut[1];

  // Catch fast scrolls at the entrance in either direction, including a jump
  // whose next frame would otherwise cross the entire transition.
  if (from < start) return Math.min(next, start);
  if (from > end) return Math.max(next, end);
  if ((from === start && next <= start) || (from === end && next >= end)) return next;

  const { openingSeconds, finaleSeconds, finaleRate, easeSeconds } = BINARY_HOLE_PACING;
  const openingRate = (end - start) / (
    openingSeconds + finaleSeconds * finaleRate + easeSeconds * (1 - finaleRate) / 2
  );
  const slowAt = start + openingSeconds * openingRate;
  const slowBlend = smooth(from, slowAt, slowAt + easeSeconds * openingRate * (1 + finaleRate) / 2);
  // Hand off at the original speed by the first frame of the tunnel run.
  const handoff = smooth(from, BINARY_HOLE.fadeIn[0], BINARY_HOLE.run[0]);
  const diveRate = lerp(BINARY_HOLE_PACING.laptopDiveRate, 1, handoff);
  const step = openingRate * lerp(1, finaleRate, slowBlend) * diveRate * seconds;
  return next >= from ? Math.min(next, end, from + step) : Math.max(next, start, from - step);
}

