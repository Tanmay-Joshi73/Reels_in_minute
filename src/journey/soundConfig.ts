/**
 * Sound bed (src/journey/dom/soundBed.ts). Off by default; nothing plays until the visitor turns it on.
 * Levels are linear gains before the master volume. See TUNING.md.
 */
import { BINARY_HOLE, BINARY_TRANSITION_ENABLED } from "./backups/binary-transition/timeline";

export const SOUND = {
  /** Default master volume (0-1) and the loudest the slider allows, as a gain. */
  volume: 0.6,
  maxGain: 0.12,
  /** Seconds: fade on toggle, duck when the tab is hidden, and how fast the mix follows the story. */
  fadeIn: 0.8,
  fadeOut: 0.45,
  duck: 0.25,
  follow: 0.35,
  /** 120 BPM thump (seconds between beats) and the audio scheduler's look-ahead. */
  beat: 0.5,
  lookAhead: 0.12,
  /** Low drone: base frequency (Hz), and the low-pass it opens from/to as the story goes deeper. */
  drone: { hz: 55, filterFrom: 180, filterTo: 900 },
  /** Bit ticks while the hole decodes: rate (per second) at rest and at full scroll speed. */
  ticks: { min: 0, max: 22, level: 0.18 },
  /** Riser during the fall: band-pass sweep (Hz). */
  riser: { from: 300, to: 2600, level: 0.5 },
  /** One-shots: the whoosh at the pass-through, the chime when the story reaches Book. */
  whooshLevel: 0.9,
  chimeLevel: 0.35,
} as const;

/** Mix per story point: crowd wash, beat, drone. Linearly interpolated between stops. */
export const SOUND_MIX: { at: number; crowd: number; beat: number; drone: number }[] = [
  { at: 0, crowd: 0.15, beat: 0, drone: 0.25 }, // Call: a quiet room, a phone about to ring
  { at: 0.09, crowd: 0.6, beat: 0.35, drone: 0.15 }, // Arrive: doors open
  { at: 0.18, crowd: 0.9, beat: 0.8, drone: 0.1 }, // Moment: the peak of the night
  { at: 0.3, crowd: 0.35, beat: 0.25, drone: 0.4 }, // Craft: into the edit
  ...(BINARY_TRANSITION_ENABLED ? [
    { at: BINARY_HOLE.zoom[0], crowd: 0, beat: 0, drone: 0.7 }, // the fall
    { at: BINARY_HOLE.fadeOut[1] + 0.02, crowd: 0, beat: 0.3, drone: 0.35 }, // the rebuilt cut
  ] : []),
  { at: 0.64, crowd: 0.3, beat: 0.75, drone: 0.15 }, // Drop
  { at: 0.76, crowd: 0.45, beat: 0.6, drone: 0.1 }, // Proof
  { at: 0.97, crowd: 0.1, beat: 0, drone: 0.2 }, // Book: settle down
];
