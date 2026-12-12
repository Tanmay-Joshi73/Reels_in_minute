export const SCROLL_LERP = 0.065;
export const CHAPTER_SCROLL_DURATION = 1.4;
// Film grain / light-leak overlay (FilmLight.tsx): grain refresh while the page is at rest, and the
// progress past which a resting page stops redrawing entirely (it wakes on scroll).
export const FILM_GRAIN = { idleFps: 12, sleepFrom: 0.97 };
// Nav jumps further than `maxTravelChapters` cut through a dark cover instead of fast-forwarding
// the story (src/journey/dom/jumpCut.ts). Seconds; colour matches the page ink.
export const JUMP_CUT = { maxTravelChapters: 1, fadeIn: 0.22, hold: 0.06, fadeOut: 0.45, colour: "#0e0e10" };
// Magnetic controls (src/journey/dom/magnetic.ts): reach from the element's edge (px), how much of
// the pointer's offset from its centre it follows, the most it moves (px), and the per-frame easing.
export const MAGNETIC = { radius: 56, pull: 0.22, max: 7, ease: 0.18 };
// Idle life (Rig.tsx): while the scroll rests and the 3D stage is visible it still renders at `fps`,
// so the handheld drift, dust and a slow camera breath (`breathe`, world units) keep moving.
export const IDLE_LIFE = { fps: 20, breathe: 0.025 };
// Device tilt (Rig.tsx) on touch devices: degrees of tilt for full parallax, and its strength (0-1).
export const TILT = { range: 22, strength: 0.8 };
export const VELOCITY_SKEW_LIMIT = 6;
export const VELOCITY_SETTLE_DURATION = 0.6;
export const MOBILE_MOTION_STRENGTH = 0.5;
export const HEADING_LINE_STAGGER = 0.08;

// Film-card scene tuning
export const VELOCITY_REFERENCE = 30;        // Lenis velocity treated as "full speed"
export const CAMERA_DAMPING = 9;             // higher = snappier follow of the scroll scrub
export const CARD_TILT_DEGREES = 14;         // rotateY of side cards toward the centre
export const CARD_FAN_DEGREES = 2.4;         // rotateZ fan-out of side cards
export const CARD_DEPTH_PX = 60;             // how far side cards sink in Z
export const CARD_VELOCITY_SPREAD = 0.07;    // gap growth at full scroll speed
export const POINTER_PARALLAX_DEGREES = 3.5; // mouse tilt
export const POINTER_PARALLAX_SHIFT = 0.045; // mouse shift, as a fraction of card width

// Proof wall geometry and scroll response
export const PROOF_DAMPING = 7.5;         // exponential response per second
export const PROOF_COUNTER_DURATION = 0.9; // fraction of the spotlight scrub
// Reels the wall may decode at once, per tier. Two at once cost mobile ~a fifth of its frames
// (p95 33 ms); with 1, the front orbit reel takes over from the lead phone while it is in front.
export const PROOF_MAX_VIDEOS = { mobile: 1, tablet: 2, desktop: 2 } as const;

// Story pacing. The story progress `p` follows the scroll with damping, but it
// cannot move faster than a speed limit, so one hard flick cannot skip a beat.
// The limit grows with the distance still to cover, so long jumps still catch up.
export const STORY_DAMPING = 4.4;          // exponential follow rate per second
export const STORY_MAX_SPEED = 0.034;      // p per second when close to the scroll
export const STORY_CATCH_UP = 1.5;         // extra p per second for each unit of lag
export const STORY_TRAVEL_SPEED = 0.9;     // p per second during nav jumps
// How far (in viewport heights) the scroll may run ahead of the story. Wheel input past it is
// absorbed and touch momentum is stopped there, so one hard flick cannot carry the story through a
// chapter. Normal scrolling stays under it, so it never slows a steady scroll. 0 disables.
export const STORY_SCROLL_LEAD = 1.25;

// Scroll length of the story, in viewport heights. Longer = calmer transitions.
export const STORY_DESKTOP_VH = 2900;
export const STORY_MOBILE_VH = 2100;

// Copy choreography: eyebrow -> heading lines -> body, replayed on every entry.
export const COPY_REVEAL_DURATION = 1.1;
export const COPY_HIDE_TIMESCALE = 2.4;
