# Site audit — Reels in Minutes

Phase 1 audit of the whole site, run 12 Dec 2026 on commit `4775539`.

## How it was measured

- **Screens.** `scripts/audit.mjs` ran headless Chrome on the laptop's real GPU (Intel Raptor Lake iGPU over Vulkan, a fair stand-in for a mid-range laptop). Four viewports: 1920×1080, 1440×900, 820×1180 @2x touch, 390×844 @2x touch. Each got 17 progress points: 0, 0.1 … 1.0, plus every chapter boundary and the black hole. Each viewport also got the contact section and footer.
- **Scroll feel.** On 1440 and 390, the same script ran real input: a steady wheel or scroll, one hard flick per chapter, and the keyboard.
- **Lighthouse.** Version 12, run against the production build (`next start`, port 3001).
- **Flashes.** `scripts/flash-check.mjs` records the screen and `scripts/flash-analyse.py` counts flashes. A flash is a pair of opposing changes in relative luminance of at least 0.1, checked on the whole frame and on five regions.
- **Code review.** A read-only code audit (accessibility, robustness, SEO, performance), spot-checked against the running app.
- **Not covered yet.** WebKit, Firefox and real iOS/Android devices were not tested: only Chromium is installed for Playwright. The 4× CPU / Slow 4G figures are Lighthouse's simulated mobile throttling, not a separate run.

Evidence lives under `qa/audit/before/`:
- `report.json` holds per-point metrics, pacing and console output.
- The contact sheets are `sheet-*.jpg`, and Lighthouse output is in `lighthouse/`.
- The flash captures are in `flash/`, and the per-viewport screenshots are in `<viewport>/<p>.jpg`.

The raw frames are git-ignored and kept locally.

## Baseline numbers

| Metric | Desktop | Mobile (Lighthouse throttled) |
|---|---|---|
| Lighthouse Performance / A11y / Best practices / SEO | 95 / 92 / 100 / 100 | 65 / 92 / 100 / 100 |
| LCP | 1.2 s | **5.9 s** (element: `.rim-call-device`, the Call phone mock) |
| TBT / TTI | 30 ms / 1.9 s | **390 ms / 8.4 s** |
| CLS (load, no scroll) | 0.004 | 0 |
| CLS during the scroll sweep (programmatic jumps) | 0.26–0.33 | 0.46–0.67 |
| Page weight | 8.7 MB | 6.8 MB |
| Loader visible (localhost, no throttle) | 2.1–2.3 s | 2.3 s |
| Median FPS while scrolling, every chapter (real GPU) | 60 | 60 |
| Frames over 20 ms while scrolling Proof | 0–8 % | **34 %** (p95 33 ms) |
| Worst single frame entering the black hole | 117 ms | **500 ms** |
| Live canvases at once | 4–5 | 4–5 |
| Videos playing at every progress point | 6 of 9 | 6 of 9 |
| Console | 0 errors. 1 warning (`THREE.Clock` deprecated). 2 aborted video requests. | same |
| Worst flash rate in any 1 s | **5** (fast scroll through the hole) | — |

Steady scroll at 2000 px/s (1440×900) took these times per chapter:

| Call | Arrive | Moment | Craft | Drop | Proof | Book |
|---|---|---|---|---|---|---|
| 2.1 s | 1.7 s | 2.7 s | 8.4 s | 2.7 s | 8.0 s | 3.4 s |

## Findings

Priority: **P0** broken or unsafe (fixed now) · **P1** hurts quality (Phase 3) · **P2** polish. Effort: S under 2 h · M up to 1 day · L more than 1 day.

### P0: broken or unsafe (fixed in this pass)

| # | Finding | Evidence | Root cause | Fix | Effort |
|---|---|---|---|---|---|
| 0.1 | **The Craft fall strobes at speed: 5 flashes in 1 s, which fails WCAG 2.3.1.** The black-hole white-out can also be crossed in a single frame. | `flash/hole-fast-scroll`, `flash-hole-fast-scroll.jpg` (luminance 0.07 ↔ 0.19 several times a second, then a 1-frame white-out at 1712 ms) | Tunnel travel is unbounded with scroll speed, so big bright pieces sweep past the camera many times a second. The white-out and flash were pure functions of scroll position, with no rate limit. | `SAFETY` config. The white-out and flash play a timed envelope, at most once per 1.2 s, with a rate-limited level when the scroll is parked. Pieces near the camera dim and bloom eases off as tunnel speed rises. The white-out peak drops from 0.8 to 0.6. **After: 1 flash/s.** | M |
| 0.2 | **"Book a shoot" and "Skip story" fast-forward the whole story in about 1.3 s:** 3 flashes/s (at the limit), light-leak cuts, and the logo marquee flickering over other scenes. | `flash/book-cta` (3/s), `flash/skip-story`, `p0-after/flash-skip.jpg` (TEDx strip over the hole hand-off) | `allowTravel()` lets the Rig play every scene at travel speed. FilmLight cuts fire on the way. DOM layers keyed to raw scroll run out of step. | `src/journey/dom/jumpCut.ts`. A jump further than one chapter fades a dark cover in, snaps underneath, then fades out. Adjacent chapters still travel. Light-leak cuts are held at 0 during travel. **After: 0 flashes/s, lands on #contact.** | M |

### P1: hurts quality (Phase 3)

| # | Area | Finding | Evidence | Root cause | Proposed fix | Effort |
|---|---|---|---|---|---|---|
| 1 | Pacing | **One hard flick skips most of a chapter, or into the next one.** Drop to Proof (0.645 → 0.785 desktop, → 0.790 mobile). Call to mid-Arrive. Moment to Craft. | `report.json` › `pacing.flicks` | `STORY_CATCH_UP` 1.5 lets the story catch up with a scroll that ran 3–4 viewports ahead. Nothing limits how far ahead the scroll can get. | Cap the scroll's lead over the story per chapter (absorb wheel and touch input past the cap, as SmoothScroll can through Lenis `virtualScroll`). Add soft beat snapping. | M |
| 2 | Pacing / visual | **Handoff out of the black hole lands on an over-zoomed editor with clipped text** ("Edit note", "Cut c", "ide / op / udio"). | `1920/0_3490.jpg`, `zoom1.jpg` | The camera zoom back out of the preview (`BINARY_HOLE.zoom` / `fadeOut`) overlaps the editor DOM at about 3× scale. | Hold the full-bleed rebuilt frame until the editor is back to 1×, or crop or fade the editor panels during the zoom. | M |
| 3 | Visual | **Craft 0.43–0.60 is flat:** a lone vertical clip on near-black for about 15 % of Craft, right after the most intense scene. | `1920/0_4270`, `0_5000`, `0_5400` | The filmstrip-to-comparison stretch has no environment or grade. | Carry the hole's last palette and grain into this stretch, add the Phase 4A match-cut and a subtle backdrop. | M |
| 4 | Layout | **Tablet and mobile Proof (p ≈ 0.9):** the logo marquee and "Trusted by…" line run over the header, the HUD badge and the "One crew…" heading. | `390/0_9000.jpg`, `820/0_9000.jpg`, `zoom1.jpg` | `RippleLogoMarquee` is placed in document scroll (`top` from `RIPPLE_LOGOS_START`), not story progress. It drifts against the paced story and overlaps on short or narrow viewports. | Drive the marquee from progress like the other scenes, and reserve a safe area under the header. | S–M |
| 5 | Perf | **Mobile LCP 5.9 s, TTI 8.4 s.** The LCP element is the DOM Call phone, which only shows after the loader. | Lighthouse mobile | The loader waits for fonts, then `journey.mp4` (3.9 MB) `loadeddata`, then the first canvas frame. The Call scene is DOM and could show at once. | Reveal Call as soon as fonts are ready. Load the canvas and video behind it. Make the loader a short brand sting (Phase 4D) that never waits on video. | M |
| 6 | Perf | **Six Scene 09 videos autoplay from page load and never pause** (playing at every point, 0 → 1). | `report.json` › `videosPlaying = 6` everywhere. `Scene09EveryStage.tsx:55-63` | `autoPlay` overrides `preload="none"`. The container is `visibility:hidden`, which doesn't stop decoding. | Drop `autoPlay`. Call `play()` / `pause()` from the scene's existing visibility subscriber. | S |
| 7 | Perf | **The main R3F canvas and the journey video keep rendering while the canvas is invisible** (p < 0.42 and 0.66–0.86). | `CanvasStage.tsx:97-103`, `video.ts:52-56`, `Journey.tsx:205-217` | VideoGate plays whenever p < 0.97. `requestVideoFrameCallback` invalidates every video frame. | Compute stage visibility once. Pause the video and stop invalidating while hidden. | S–M |
| 8 | Perf | **FilmLight's rAF never stops.** It redraws grain at 24 fps forever, on a full-screen `mix-blend-screen` layer, even on the contact form. | `FilmLight.tsx:171-180` | No idle exit. | Stop when cut ≈ 0 and velocity ≈ 0, wake on `subscribe`. Use static grain past p 0.97. | S |
| 9 | Perf | **4–5 live canvases / WebGL contexts at once:** R3F, BinaryHole, LaptopChassis (never unmounted), FilmLight, and a leaked `hasWebGL` probe. | `report.json` › `canvases = 5`. `MomentLaptopChassis.tsx:56-67`, `Journey.tsx:40-47` | Each effect got its own renderer. | Release the probe. Unmount LaptopChassis after p 0.39. Create BinaryHole near its window and dispose after. (Merging renderers is L, so it's deferred.) | M |
| 10 | Perf / CLS | **Scroll-driven layout animation.** Arrival photo and story frame animate `inset`, which counts as layout shift while scrolling. | `report.json` › `vitals.shifts` (`rim-arrival-photo` 0.12–0.23, `rim-call-storyFrame` 0.17–0.35). `Scene02Arrival.tsx:50` | Animating layout properties instead of compositor ones. | Animate with `transform` (translate/scale) plus `clip-path: inset()`. | S–M |
| 11 | Perf | **Mobile Proof runs about 30 fps while scrolling** (34 % of frames over 20 ms, p95 33 ms). Desktop is fine. | `report.json` › `390.pacing.down.proof` | Proof wall: about 25–40 draw calls plus video textures on a DPR-2 canvas. | Lower DPR or detail for the Proof wall on the mobile tier. Pause off-screen reels. | M |
| 12 | Perf | **Hitch entering the black hole:** worst frame 500 ms on mobile, 117 ms on desktop. | `report.json` › `pacing.down.craft.worst` | First-use shader compile for the tunnel, rings and post passes. | `renderer.compile()` and a warm-up render on idle before p reaches 0.30. | S |
| 13 | A11y | **Red text fails contrast:** `#e0262c` on ink is about 3.2:1 (eyebrows, form errors, the mobile menu CTA). | Lighthouse `color-contrast`. `EnquiryForm.tsx:245`, `Header.tsx:81` | One red for both fills and text. | Add a lighter text token (about `#ff5a5f`, 5:1). Keep `#e0262c` for fills. | S |
| 14 | A11y | **Form fields show no focus ring** (border colour change only). | Tab probe: `ring=none` on every input, select and textarea. `EnquiryForm.tsx:17` | `focus:outline-none` overrides the global `:focus-visible` ring. | Restore a `focus-visible` ring. | S |
| 15 | A11y | **The skip link skips nothing.** `#main` wraps the nav, and the link shares `z-60` with the loader. | `layout.tsx:107`, `Journey.tsx:258-267`, `Loader.tsx:63` | Wrong target. | Target the story and contact content with `tabIndex=-1`, and raise its z-index. | S |
| 16 | A11y | **The server-rendered loader covers the page without JS and announces a 0–100 counter.** | `Journey.tsx:264`, `Loader.tsx:61-84` | Overlay rendered in the pending state, counter in a live region. | Hide it without JS, mark the counter `aria-hidden`, make the background `inert` while loading. | M |
| 17 | Robustness | **No error boundary or error/404 pages.** A failed GLB or Canvas creation unmounts the whole page, contact form included. | No `app/error.tsx`, `app/not-found.tsx`. `Phone.tsx:309` | — | Wrap CanvasStage in a boundary that falls back to the static story. Add branded `error.tsx` and `not-found.tsx` with the CTA. | S |
| 18 | Robustness | **BinaryHole ignores WebGL context loss.** Its opaque overlay would show black over the hole stretch. | `BinaryHole.tsx:422` (no `webglcontextlost` listener) | — | On loss, stop the rAF and hide the overlay. Resume on restore. | S |
| 19 | Security | **`next` 16.4.3 has 7 moderate advisories,** fixed in 16.5.1. `cross-spawn` (critical, Windows-only, dev dependency chain). | `npm audit` | — | Upgrade `next` to 16.5.x, a minor bump outside the current `^` range. **Needs your OK.** | S |
| 20 | SEO | **Case-study pages drop the site's Open Graph fields** and reuse the homepage Twitter title and image. | `app/case-studies/[slug]/page.tsx:36-40` | Next merges metadata shallowly. | Spread a shared base, add per-page `url` and `twitter`. | S |
| 21 | Trust | **The Proof wall shows view counts on clips that the footer calls "demonstration only, not client work."** | `proofData.ts:3-10`, `Footer.tsx:82-100` | Content. | **Your call:** confirm the figures, or label them illustrative. | S |

### P2: polish

| # | Finding | Evidence | Proposed fix |
|---|---|---|---|
| 22 | Chapter lengths are uneven at steady scroll (Arrive 1.7 s vs Craft 8.4 s) | `pacing.down` | Rebalance in the Phase 4 beat curves |
| 23 | Book opens on the dimmed previous scene; Book content arrives only after the story ends | `1920/0_9700.jpg` | Match-cut into Book (Phase 4A/F) |
| 24 | The HUD clock badge stays over footer content on mobile | `390/footer.jpg` | Hide it past the story end |
| 25 | Page title never changes per chapter | `report.json` › `title` | Update `document.title` on chapter change |
| 26 | Sound toggle: the visible text doesn't match its accessible name; aria-label on a role-less div | Lighthouse `label-content-name-mismatch`, `aria-allowed-attr`. `SoundToggle.tsx:222`, `Scene01Call.tsx:145` | Fixed label plus `aria-pressed`; `role="img"` |
| 27 | SoundToggle stacks noise sources on every toggle and keeps playing while the tab is hidden | `SoundToggle.tsx:56-89` | Keep and stop the source; pause on `visibilitychange` (part of Phase 4C) |
| 28 | Chapter nav is hidden below 1280 px; jumps don't move focus | `JourneyNav.tsx:77` | Compact chapter menu; focus the heading after a jump |
| 29 | Looping videos and the marquee have no pause control (WCAG 2.2.2) | `Scene09EveryStage.tsx`, `globals.css:126` | Pause on hover and focus, or a pause control |
| 30 | FilmLight speed streaks re-pick at 12 Hz (thin red rows) | `FilmLight.tsx:84-89` | Re-pick at 3 Hz or cross-fade |
| 31 | Shard bursts run on wall-clock time (≤ 1.35 Hz, below the flash threshold) | `BinaryHole.tsx:141` | Smooth the burst edge |
| 32 | Per-frame allocations and layout reads (`toLocaleString`, `getBoundingClientRect` in the hole loop; `new Euler` in HeroScreen) | `BinaryHole.tsx:584,688`, `HeroScreen.tsx:190,203` | Cache them |
| 33 | GPU contexts are not force-released on unmount | `BinaryHole.tsx:723`, `FilmLight.tsx:197` | `forceContextLoss()` |
| 34 | A stale `#chapter` hash overrides the refresh position | `JourneyNav.tsx:65`, `Journey.tsx:172` | Clear it on user scroll |
| 35 | Resize triggers a double `ScrollTrigger.refresh()` with no debounce | `Journey.tsx:221-229` | Debounce |
| 36 | No iOS autoplay fallback for the canvas video (unverified on a device) | `video.ts:59-65` | Poster texture, retry `play()` on first touch |
| 37 | `public/` is 47 MB, including about 20 MB of unreferenced files (`*-1080.*`, `pdf-pages`, `hero-phone-reel.png`, …) | `du` | Remove them after you confirm |
| 38 | `THREE.Clock` deprecation warning; two aborted preloads (`edited-720.mp4`, `lights-transfer.webm`) | console | `THREE.Timer`; drop the duplicate preload |
| 39 | Case-study header hides "Book the crew" on phones; CTA wording differs ("Book a shoot" / "Book the crew") | `Header.tsx:43` | One label, always visible |
| 40 | JSON-LD is missing `image` / `areaServed`; robots hard-codes the URL; no apple-touch icon | `layout.tsx:80-99`, `robots.ts:9` | Fill them in |
| 41 | Keyboard Tab goes from the header straight to the form (the story has no stops) | Tab probe | Chapter headings as focus targets (with #28) |

### Checked and fine

- No hydration warnings, page errors or failed requests other than the two aborted preloads.
- No horizontal overflow at any viewport.
- "Book a shoot" is visible at every progress point on all four viewports, and in static mode.
- WhatsApp has a correct `wa.me` link, `rel`, an aria-label, and is on every route.
- The reduced-motion static story renders every chapter: one `h1`, seven `h2`s, no canvas, no errors.
- Sound is off by default and nothing plays audio on its own; all videos are muted and `playsInline`.
- BinaryHole stops its loop when it's hidden or the tab is hidden.
- The OG image exists at 1200×630.
- Sitemap and canonical are correct.
- SEO and Best practices both score 100.
