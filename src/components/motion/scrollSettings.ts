export const SCROLL_LERP = 0.08;
export const CHAPTER_SCROLL_DURATION = 1.4;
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
export const PROOF_PERSPECTIVE_PX = 1450;
export const PROOF_CURVE_DEGREES = 7;     // Y rotation per column from centre
export const PROOF_CURVE_DEPTH = 9;       // Z recession per squared column
export const PROOF_COLUMN_DRIFT = 0.40;   // fraction of one card height across the scrub
export const PROOF_VELOCITY_DRIFT = 38;   // maximum additional drift in pixels
export const PROOF_SPOTLIGHT_SCALE = 1.35;
export const PROOF_SPOTLIGHT_DEPTH = 38;
export const PROOF_DAMPING = 15;         // exponential response per second
export const PROOF_COUNTER_DURATION = 0.9; // fraction of the spotlight scrub
