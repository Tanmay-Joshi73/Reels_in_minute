# QA — scroll journey

Run on 2026-12-09 against the **production build** (`next build && next start -p 3100`), headless Chromium 1194 (Playwright 1.56.1) with SwiftShader software WebGL.

```bash
node scripts/qa.mjs http://localhost:3100 --frames      # screenshots, stats, form, reduced motion
node scripts/qa-interact.mjs http://localhost:3100      # wheel, keyboard, nav anchors, drag, video gating
```

Output: `qa/<viewport>/NN-scene-pXXX.png`, `qa/desktop/frames/<boundary>/`, `qa/report.json`, `qa/interact.json`.

## Results

| Check | Result |
| --- | --- |
| Screenshots, 15 progress points × 4 viewports (1680×1050, 1440×900, 1024×768, 390×844) | pass, all reviewed |
| Transition frame sequences (S1→S2, S2→S3, S3→S4, S4→S5; 9 frames each, desktop) | pass: continuous, no pops or blank frames |
| Console errors / page errors / failed requests | 0 on every viewport |
| Remote requests at runtime | 0 (fonts self-hosted by `next/font`, media local) |
| Draw calls per frame (incl. reflector pass) | max 42 desktop, 61 tablet/mobile first frame; budget 150 |
| Initial JS on `/` (gzip, 10 scripts) | 241 KB; budget ~250 KB. three.js / R3F / drei load in the lazy canvas chunk |
| HTML (gzip) | 10.5 KB |
| Loader to ready (SwiftShader, localhost) | 2.7–3.0 s |
| Video texture | readyState 4 on all viewports; plays in S1–S4, pauses at the contact section |
| Wheel scroll (Lenis) | progress advances and settles; no jitter |
| Keyboard PageDown | advances ~0.15 p per page |
| Nav anchor "Transform" | lands at p 0.505 in ~2 s; hash `#transform`; counter "03 / 05" |
| "Start a reel" CTA | scrolls to `#contact` |
| Drag-to-scrub (S3) | divider follows pointer left and right; scroll pauses during drag, resumes after |
| Form: empty submit | 3 inline errors, focus moves to Name |
| Form: popup blocked | alert with "Open WhatsApp" and "send it by email" links |
| Form: success | status panel; `wa.me/919766525043`; payload identical to the original contract |
| Reduced motion | no canvas; 5 stacked sections with posters and click-to-play |
| `tsc`, `eslint`, `next build` | pass |

## Fix loop (issues found by QA and fixed)

1. **Scene 02 headline collided with the screen and the workspace.** Moved beside the screen during its flight (p 0.145–0.235); side panels now land after it fades.
2. **Scene 03 screen clipped under the nav.** Camera pulled back at p 0.50 and 0.62.
3. **Phone body misaligned with the screen mid-transition (p 0.70).** Phone is now built around the travelling screen's live pose.
4. **Scene 05 had no visible change between p 0.88 and 1.** The journey now ends when `#contact` reaches 18% from the top, so S5 is the contact section rising over the dimming, blurring canvas.
5. **1024×768 and 390×844: copy overlapped the subject.** Added a camera framing offset (`setViewOffset`) driven by the same visibility windows as the copy; near-square screens get smaller side copy, portrait gets bottom copy with the subject lifted.
6. **Mobile scroll cue overlapped the paragraph; "Ready to publish" overlapped the phone.** Cue hidden on portrait; tick moved to the top-right on portrait and to beside the shifted phone on near-square screens.
7. **Contact section entered early on mobile** (shorter spacer). Spacer is 700vh on all tiers.
8. **Debug draw calls reported 1.** Probe now sums every pass in a frame.
9. **Reduced-motion poster too tall.** Constrained.
10. **Stale `.next` served old CSS in dev.** Cleared; note for future dev sessions.

## Not verified here (needs a real device)

- **FPS on real GPUs.** SwiftShader renders on the CPU, so its FPS numbers mean nothing. Check on a mid-range laptop and phone with `?debug`; `PerformanceMonitor` drops DPR and the reflector on decline.
- **LCP on a real network.** The LCP element is the scene 01 headline (DOM text, rendered before the canvas). It was not measured with throttling.
- **H.264 path.** Playwright's Chromium has no H.264, so QA exercised the WebM fallback; Chrome, Safari and Edge will load `journey.mp4`.
- **iOS Safari** autoplay and video-texture behaviour, and touch drag on a real phone (desktop QA used mouse events; mobile QA emulated touch for scrolling only).
- **WebGL context loss** was handled in code (falls back to `StaticJourney`) but not forced in QA.

## Round 2 — screen-recording review (2026-12-09)

Source: "Reels in Minutes: Scroll-Journey Review and Animation Upgrades" (PDF). The review found that the bad frames came from choreography (hard swaps), not GPU load. Each defect now maps to a `p` range and the behaviour required there:

| # | Defect | p range | Behaviour now |
| --- | --- | --- | --- |
| 1 | S1→2 preview pops; hero text lingers | 0.035–0.235 | Hero copy leaves by 0.075, drifting up with blur. Camera dollies in (0–0.10), then pushes through the screen plane (0.10–0.149) with a focus-pull blur (0.112–0.148). A soft white flash (0.136–0.153) turns dark (0.145–0.164) at the crossing (0.15). Studio props and beam swap out under the flash. Past the crossing the same clip is locked to the lens and travels, scales and rotates into the preview (0.151–0.235) |
| 2 | S3→4 side-on, small, dark phone; washed-out picture | 0.60–0.80 | Scale pulse at the payoff (0.60–0.655). The screen morphs, still facing the viewer (0.645–0.72), while the phone body builds around it. The phone swings out to 35° (0.645–0.70), then turns back with an overshoot and settles (0.70–0.80). Camera is closer, rim lights and a floor pool fade in, and the glass layer is removed. The picture is the same graded sample edit; its two b-roll cutaways are part of that edit |
| 3 | S5 ghost phone, nav collision, stacked headline | 0.88–1.0 | Phone sinks and fades (0.90–0.97). Canvas becomes a dim, blurred backdrop (0.90–0.995: opacity 0.2, blur 14px). Nav gains a backdrop past 0.93. Headline reveals line by line with a masked slide-up, and fields stagger in (CSS `view()` timelines). Dense frames show a single headline; the stacked look in the recording was most likely capture frame-blending during the slide |
| 4 | S1 empty | 0–0.15 | Camera starts at 9.4 instead of 14 (screen about 2.4× larger). Beam 2× brighter, 420 dust motes, stronger floor reflection, slow ring-light flicker, key light rising 170→280 with the dolly, lighter vignette |
| 5 | S2 small and dim | 0.151–0.46 | Camera about 1 unit closer; preview 2.15 tall (was 1.9). Panel type about 1.35× larger, brighter text and panels, grade panel near full opacity. Razor blade with a flash at each cut, segments re-sequence with overshoot, beat ticks pulse as the playhead passes, a cursor drags the gamma wheel (BEFORE → AFTER), and a render-complete flash dims the panels while the preview scales up |
| 6 | S4 under-lit | 0.645–0.90 | Two rim spots (warm and cool), stronger front fill, a lighter metallic frame and a warm floor pool. "Ready to publish" is 2× larger with a glow pulse |
| 7 | Dev leftovers | all | Debug HUD only with `?debug`; `devIndicators: false`; floating WhatsApp button hidden on the home page (contact section has WhatsApp) |
| 8 | Pacing | all | Journey scroll is 1100vh (was 700vh): the same wheel input now covers 0.31 of p instead of 0.49. Lens breathing: the field of view opens up to 1.6° with scroll speed |

Also added in S3: a 3D tilt that follows the divider, and four effect chips (cuts, punch-in, captions, grade) that light up as the divider passes. The chips are hidden on narrow screens.

**Round 3 (user feedback, "the zoom-in looks bad").** The S1→2 push-through, white/dark flash and focus-pull blur were removed and replaced by the continuous hand-off described in DESIGN.md §7 (`HANDOFF` in `timeline.ts`). Desktop frames were captured every 0.015 of p from 0.06 to 0.24 (1440×900): the move is continuous, with no camera swap and no console errors. The note on the 0.149 camera swap below refers to round 2 and no longer applies.

**Dense boundary QA** (`node scripts/qa.mjs <url> --dense`) captures a desktop frame every 0.005 of p across S1→2 (0.10–0.25), S3→4 (0.60–0.76) and S4→5 (0.84–1.00), into `qa/desktop/dense/`. All 97 frames were reviewed: no hard swaps remain. The only sub-0.005 change is the intended camera swap at 0.149–0.151, which happens under the opaque flash.

**Round 2 results** (production build): 0 console errors and 0 remote requests on all 4 viewports. Max draw calls 36 desktop, 56 tablet. The form contract is unchanged and passes. Reduced motion passes. Interaction test passes (nav lands at p 0.493, drag override works). Mobile S2 framing was fixed after the first pass (pull-back capped at 1.75× on portrait).

**Still to do by hand:** re-record with OBS at a steady 60 fps on a real GPU (the review notes the capture itself dropped frames).
