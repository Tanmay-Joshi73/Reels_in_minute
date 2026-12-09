# PROGRESS

## Phase 0 — Discovery ✅
`DISCOVERY.md`: architecture audit, form contract (WhatsApp / mailto, no endpoint), routes and SEO to preserve, verified facts, missing facts (address, hours, pricing, testimonials), stock-source check.

## Phase 1 — Design ✅
`DESIGN.md`: palette (#07070A / #F2F2F5 / accent #FF6A1F), Inter Tight + JetBrains Mono, architecture, master timeline, camera keys, hero-screen anchors, tiers and fallbacks, copy, deviations.

## Phase 2 — Assets ✅
`scripts/build-assets.sh` downloads one CC BY 3.0 Wikimedia Commons video (Festival d'été de Québec) and builds raw, sample-edit and atlas videos (H.264 + VP9, 24 fps, faststart) plus posters into `public/media/`. Provenance is in `LICENSES.md`.

## Phase 3 — Build ✅
- **Foundation:** `src/journey/` contains
  - a single R3F canvas, loaded with `next/dynamic` (`ssr:false`) and `frameloop="demand"`;
  - Lenis + GSAP ScrollTrigger;
  - a ref-based progress store damped in `useFrame`;
  - a keyframed camera with handheld drift and pointer parallax;
  - the debug probe (`?debug`) and deterministic `?p=`.
- **Scene 01:** studio with key, rim and practical lights, reflector floor, light beam with dust, and the raw clip on a monitor.
- **Scene 02:** the screen flies into the editor preview. The timeline, grade and effects panels are drawn on canvas textures, with beats for assemble, transitions, audio, captions, grade and lock.
- **Scene 03:** split shader comparing raw and sample edit, drag-to-scrub, light-sweep payoff.
- **Scene 04:** procedural phone built around the screen, yaw 35° → 0°, and the "Ready to publish" ring and tick.
- **Scene 05:** the canvas dims and blurs as the contact section rises. It contains the enquiry form (inline validation, pending and popup-blocked states), verified contacts, services and links to the case studies.
- **Fallbacks:**
  - reduced motion, `?static`, no WebGL and WebGL context loss all fall back to a static stacked sequence;
  - tablet and mobile tiers;
  - framing offset for near-square and portrait screens.
- **Site:** case pages keep their header through `app/case-studies/layout.tsx`. The old home sections were removed. Sitemap, robots, metadata and JSON-LD are unchanged.

## Phase 4 — QA ✅
`QA.md` covers results and the fix loop: 10 issues found and fixed. Scripts are `scripts/qa.mjs` and `scripts/qa-interact.mjs`; output is in `qa/`.

## Round 2 — review fixes ✅
All eight defects and the requested animations from the screen-recording review are implemented. Each is mapped to its p range in `QA.md` (Round 2). A dense QA mode now checks every 0.005 of p across the risky boundaries.

## Open
- Real-device checks listed in `QA.md` (GPU FPS, throttled LCP, iOS Safari, real touch drag), and a fresh 60 fps OBS recording.
- Next.js security advisory: the build prints an upgrade recommendation (`next upgrade --agent=security`). It has not been applied yet.
