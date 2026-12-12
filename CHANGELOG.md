# Changelog

## Audit fixes: P0 and P1 (2026-12-12)

The audit's findings are in `AUDIT.md`. Each fix below is one commit, and its message carries the before/after measurement. Tunables added along the way are documented in `TUNING.md`.

**Measured on:** the production build (`next start`), headless Chrome on the real GPU, four viewports: 1920×1080, 1440×900, 820×1180 @2× and 390×844 @2×. The evidence is in `qa/audit/before`, `qa/audit/p0-after` and `qa/audit/after`.

### Summary: before → after

| Metric | Before | After |
|---|---|---|
| Lighthouse mobile (simulated), Perf / A11y / BP / SEO | 65 / 92 / 100 / 100 | **74–75** / 92 / 100 / 100 |
| Lighthouse mobile LCP: simulated / devtools throttling | 5.9 s / — | **5.2–5.8 s / 2.7 s** |
| Lighthouse mobile TBT | 390 ms | **220–250 ms** |
| Lighthouse desktop, Perf / LCP / TBT | 95 / 1.2 s / 30 ms | **98 / 1.0 s / 0 ms** |
| Page weight, mobile / desktop | 6.8 / 8.7 MB | **5.9 / 7.8 MB** (initial load) |
| Loader visible, no throttle | 2.1–2.3 s | **1.0–1.2 s** |
| CLS across the scroll sweep, 1920 / 1440 / 820 / 390 | 0.33 / 0.26 / 0.46 / 0.67 | **0.008 / 0.010 / 0.009 / 0.048** |
| Videos playing at p < 0.86, sum over sweep points | 102 | **0** |
| Live WebGL canvases from p 0.5 on | 4–5 | **3** |
| Slow frames (> 20 ms) scrolling Proof, 390 | 34 % (p95 33 ms) | **0–12 %** (audit pacing 0 %, probe 4 %) |
| Slow frames in any chapter, 1440 | 0–2 % | **0 %** |
| One hard flick from a chapter start ends in | the next chapter (4 of 6) | **the same chapter (6 of 6)** |
| Steady wheel scroll speed | 0.0284 / 0.0437 p/s | 0.0293 / 0.0437 p/s (unchanged) |
| Worst flash rate in any 1 s: fast scroll through the hole | 5 | **3** (WCAG 2.3.1 limit is 3; see Known issues) |
| Worst flash rate: Book a shoot / Skip story jumps | 3 / 1–3 | **0 / 0** |
| Red text contrast on ink | 4.1:1 | **6.3:1** |
| `npm audit` / `next build` | 2 vulns / exit 1 | **0 / exit 0** |

### P0: safety

- **Black hole no longer strobes at speed** (WCAG 2.3.1). The pass-through white-out plays as a timed, rate-limited envelope. Near pieces dim and bloom eases off while the tunnel races. Peak white-out 0.8 → 0.6. Fast scroll: 5 → 1 flashes/s (512be5b).
- **Long nav jumps cut through a dark cover** instead of fast-forwarding the whole story. Book a shoot: 3 → 0 flashes/s; Skip story: 1–3 → 0 (ea5e357).

### P1: experience and pacing

- **#1 Scroll lead cap.** One flick could carry the story through a chapter. The scroll may now run at most 1.25 viewports ahead of the story (`STORY_SCROLL_LEAD`). The normal scroll speed is unchanged, as requested (815b7d9).
- **#2 Moment → Craft handoff.** The editor's panels fade during the dolly. The dolly is measured in layout pixels, so a direct jump no longer parks the preview off-centre (c84703f).
- **#3 Craft afterglow.** The flat stretch from p 0.43 to 0.6 now carries the black hole's finale pink and blue as a soft backdrop behind the filmstrip (`CRAFT_AFTERGLOW`) (af7e239).
- **#4 Logo strip.** Fixed position, driven by story progress at the desktop rate on every device, and faded under the header. It no longer covers the Proof heading on mobile or tablet (e50bf76).
- **#10 Call frame and arrival photo** move with `translate3d` and a fixed-corner resize instead of animating `inset`. CLS from p 0 to 0.32: desktop 0.426 → 0.001, mobile 1.029 → 0.005 (820faca).

### P1: performance

- **#5 Load.** Scene 01 reveals once fonts are ready. Video sources attach after `load`, posters are deferred, three.js and the laptop model load lazily, and the first-frame `gl.compile` (a 1.85 s long task) is gone (36eb846).
- **#6 / #11 Every stage panels** play only while the scene is up and the panel is in view, instead of autoplaying from page load (808b9dc, 3f25b20).
- **#7 3D stage** skips rendering and pauses its clip while hidden (`STAGE_HIDDEN`) (74d3ca5).
- **#8 Film grain** idles at 12 fps and sleeps on the contact section (`FILM_GRAIN`) (50f6140).
- **#9 / #12 GPU contexts.** The black hole and laptop model mount only near their scenes (`HOLE_MOUNT`, `CHASSIS_MOUNT`). The hole compiles its shaders asynchronously on mount. Worst frame entering the hole: 117 / 500 ms → 33 ms (d2662a8).
- **#11 Proof wall on mobile.** One reel decodes at a time (`PROOF_MAX_VIDEOS`), and H.264 is listed before VP9 (3f25b20).
- **#18 Black hole survives a lost GPU context.** It hides, then remounts when the context is restored (6ed67cb).

### P1: accessibility

- **#13** A lighter tally red for text, `--color-tally-text` `#ff5a5f`. The brand red stays on fills (e6a18ba).
- **#14** The enquiry form shows a visible focus ring (a8606ce).
- **#15** The skip link lands past the navigation and sits above the loader (ed8f156).
- **#16** The loader is hidden without JS, its counter is silent to screen readers, and the page behind it is inert. Focusable regions behind it: 14 → 0 (f6d7b89).

### P1: robustness, SEO and honesty

- **#17** A stage error boundary, plus branded error and 404 pages with booking CTAs (8f2061a).
- **#19** next 16.4.3 → 16.5.1 and `npm audit fix` (43695a2).
- **#20** Case studies get full Open Graph and Twitter cards (20c6d79).
- **#21** Every Proof wall view count is labelled as a sample (358f0f5).

### Behaviour changes, and why

- **Hard flicks stop at the end of the current chapter.** This is the point of #1. Steady scrolling is not slowed.
- **Every stage panel clips no longer autoplay.** They play only while in view. Same look, a fraction of the decode cost.
- **On phones the Proof wall plays one reel at a time.** The front orbit reel takes over from the lead phone while it is in front.

### Known issues (not fixed)

- **Mobile LCP under simulated throttling is 5.2–5.8 s**, against a target of 2.5 s. With devtools throttling it is 2.7 s, and unthrottled it is about 0.3 s. Lighthouse's simulation charges to the LCP the requests that start before it, including the deferred three.js chunk.
- **Fast scroll through the hole measures 3 flashes in its worst second**, the WCAG 2.3.1 limit (no more than 3). After the P0 fix it was 1, but there the flick overshot the scene. With the lead cap, the run now sees the tunnel go dark and the bright Craft clip arrive. Zeroing the white-out entirely leaves the count at 3, so it is the scene hand-off, not the effect. Peak luminance is 0.33, and no red flashes. Scrubbing measures 2.
- **"Book a shoot" pill:** bone on tally is 4.19:1, below 4.5:1 for its text size. Fixing it needs a brand decision (a darker fill or larger text).
- **Pre-existing Lighthouse a11y flags** (score 92): an `aria-*` attribute on `<html>`, and the 60 %-opacity photo credits under 0.7 rem.
- **At 1440 the Every stage strip runs at about 30 fps** with four or more panels in view in headless Chrome. It measures the same with all six playing, so this is not caused by the change.
- **Not tested:** Firefox, WebKit and real devices (only Chromium is installed for Playwright).
