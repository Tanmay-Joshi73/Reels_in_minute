export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 → 1 as p goes from a to b (clamped). */
export const ramp = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInCubic = (t: number) => t * t * t;
export const easeOutBack = (t: number, c1 = 1.70158) => {
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const smooth = (p: number, a: number, b: number) => easeInOutCubic(ramp(p, a, b));

/** Visible window: fades in over [a, a+fi], out over [b-fo, b]. */
export const windowed = (p: number, a: number, b: number, fi = 0.02, fo = 0.02) =>
  smooth(p, a, a + fi) * (1 - smooth(p, b - fo, b));

/** Smooth bump that is 0 at a and b and 1 at the midpoint. */
export const bump = (p: number, a: number, b: number) => Math.sin(Math.PI * ramp(p, a, b));

/** Cheap, smooth, deterministic 1D noise from incommensurate sines (−1…1). */
export const drift = (t: number, seed = 0) =>
  (Math.sin(t * 0.83 + seed) * 0.6 + Math.sin(t * 1.37 + seed * 2.1) * 0.3 + Math.sin(t * 2.71 + seed * 3.7) * 0.1);
