# DESIGN — Reels in Minutes, scroll-driven journey

One continuous camera journey: a raw vertical clip becomes a finished reel. One canvas, one master progress value `p ∈ [0,1]`, everything a pure function of a damped `p`.

## 1. Design system

### Palette

| Token | Hex | Use |
| --- | --- | --- |
| `ink` | `#07070A` | page and studio background |
| `ink-2` (charcoal) | `#121217` | panels, form fields, editor UI surfaces |
| `ink-3` | `#1A1A21` | raised surfaces, timeline lanes |
| `mute` (silver) | `#9A9AA5` | secondary text, labels (7.3:1 on ink) |
| `bone` (soft white) | `#F2F2F5` | primary text (18:1 on ink) |
| `tally` (accent, warm orange) | `#FF6A1F` | **focus moments only**: playhead, active clip, active caption word, split divider, publish tick, primary CTA. Text on the accent is `ink` (7.2:1), never white. |

Token names are kept from the previous build (`tally`, `bone`, `mute`) so the case-study pages restyle without churn.

### Type

- **Inter Tight** (variable weights 400–700) via `next/font/google`, self-hosted at build time, `display: swap`. Headlines 600, tracking −0.035em, line-height 0.98, `clamp(2.6rem, 6.4vw, 6.2rem)`. Body 400, 1.0625–1.25rem, line-height 1.6.
- **JetBrains Mono** 400/500 for timecodes, layer names, scene counter, labels (0.68–0.75rem, uppercase, +0.14em tracking).
- Instrument Serif is dropped: one sans family, per the brief.

### Look

- Studio: key light (warm white, camera left), rim light (cool, behind the screen), a soft practical glow from the ring light. Dark, slightly rough reflective floor (desktop: `MeshReflectorMaterial`, blur, low mix), linear fog to the horizon.
- Dust motes only inside the key-light beam (instanced `Points`, ≤ 260 desktop, 120 tablet, 0 mobile and reduced motion).
- No gradients-as-decoration, no glass, no card grids, no floating shapes. Every mesh is a screen, a panel, a phone or a piece of studio kit.
- Vignette is a CSS radial overlay above the canvas (no post-processing pass). No bloom: emissive accents plus the reflector carry the glow.

## 2. Architecture

```
app/page.tsx (server)
└─ <Journey/> (client)
   ├─ <JourneyNav/>              fixed nav: logo, 5 scene anchors, CTA, progress bar, "01 / 05"
   ├─ <SceneCopy/>               fixed DOM text per scene, opacity/transform set imperatively
   ├─ <CanvasStage/>             next/dynamic(ssr:false): ONE fixed full-viewport <Canvas>
   │   ├─ <ProgressDriver/>      damps p every frame, invalidates while moving
   │   ├─ <CameraRig/>           keyframed path + handheld drift + pointer parallax
   │   ├─ <Studio/>              floor, fog, lights, props, dust            (S1, fades out in S2)
   │   ├─ <HeroScreen/>          THE clip: one mesh that travels S1→S4 (custom shader)
   │   ├─ <Workspace/>           timeline / grade / captions panels (CanvasTextures)  (S2)
   │   ├─ <SplitFx/>             divider glow + drag-to-scrub hit plane      (S3)
   │   └─ <Phone/>               rounded metal frame + glass                  (S4)
   ├─ <div id="journey-spacer">  tall scroll spacer (1100vh, all tiers); the journey ends (p = 1) when #contact reaches 18% from the top
   └─ <ContactSection/>          normal document flow (S5)
```

- **Scroll**: Lenis (smooth wheel) synced to GSAP ScrollTrigger: `lenis.on('scroll', ScrollTrigger.update)`, `gsap.ticker.add(t => lenis.raf(t*1000))`, `gsap.ticker.lagSmoothing(0)`. One `ScrollTrigger` on the spacer (`start: 'top top'`, `end: 'bottom bottom'`) writes `progress.target`. No Drei `ScrollControls`.
- **Store**: `src/journey/progress.ts`, a plain mutable object `{ target, current, scene, dragSplit, ... }` plus a tiny listener set. Never React state. DOM copy, nav and progress bar subscribe and write `style` directly.
- **Render loop**: `frameloop="demand"`. `invalidate()` is called when (a) the target changes, (b) `|target − current| > 1e-4` after damping, (c) a visible video delivers a new frame (`requestVideoFrameCallback`), (d) the intro runs, (e) the pointer moves (parallax). Idle with videos paused means zero frames.
- **Damping**: `current = THREE.MathUtils.damp(current, target, 5, delta)`. `?p=0.35` sets the scroll position on load and snaps `current` (no damping) for deterministic screenshots; `&freeze=1` (implied by `?p`) pauses the clip at a fixed time.
- **DPR**: `[1, 1.75]` desktop, `[1, 1.25]` mobile; Drei `PerformanceMonitor` steps DPR down (and disables the reflector) on sustained low FPS.
- **Scene groups**: each scene has `[enter, exit]` plus a 0.03 margin; outside it, `visible = false`. Neighbours overlap by ~0.02–0.05 of progress, so there is always something in frame.
- **Disposal**: all `CanvasTexture`, `VideoTexture`, geometries and materials created in `useMemo` are disposed on unmount. Static meshes use `matrixAutoUpdate={false}` and `updateMatrix()` once.
- **Environment**: Drei `<Environment>` with **local `Lightformer` children only** (no HDR download, no remote runtime dependency).
- **Fallbacks**: `prefers-reduced-motion` or no WebGL renders `<StaticJourney/>`: five stacked sections with posters and click-to-play `<video controls>`, no Lenis, no canvas. `webglcontextlost` swaps to the same fallback with a short message.
- **Loader**: branded overlay with real progress = average of (fonts ready, video `canplay`, first canvas frame rendered, Drei `useProgress` for any three loaders). Fades out over 600 ms.
- **Debug**: `?debug` or development mode shows p, scene, FPS, draw calls, triangles, video `readyState`/paused/time.

## 3. Master timeline (desktop, final)

| p | Scene | Camera | Key events |
| --- | --- | --- | --- |
| 0.00–0.16 | **01 Raw Moment** | wide studio → slow dolly-in until the screen nearly fills the frame | raw clip plays; dust drifts; key light swells slightly; hero copy fades out by 0.12; "Scroll" cue fades by 0.04 |
| 0.14–0.46 | **02 Creative Process** | pulls back, orbits right and tilts down to the workspace; then small pushes per beat | 0.14–0.19 clip flies from studio screen into preview (same mesh); studio props fade. 0.19–0.27 lanes draw, clip block lands on V1, splits at 3 markers, segments slide and re-sequence, playhead appears and travels. 0.27–0.33 transition glyphs (dissolve, push, zoom) pop onto cuts; preview shows a cut to B-roll and a punch-in. 0.30–0.35 waveforms draw on A1/A2, beat markers align to cuts. 0.33–0.39 caption blocks fill the text track; captions animate word by word in the preview, active word in accent. 0.38–0.43 grade panel: wheels and curve move; preview saturation, contrast and warmth ramp via shader uniform. 0.42–0.46 playhead hits the end, "Locked" stamp, panels dim, preview bypasses FX (A/B compare) and scales up to the centre |
| 0.44–0.68 | **03 Transformation** | straight-on, centred, slightly low | divider enters from the right (all raw) and sweeps left (all edited) 0.48–0.60, raw and edited are halves of one video so they are frame-locked; drag on the screen scrubs the divider (Lenis paused during drag). 0.60–0.65 signature payoff: diagonal light sweep + 4% scale bump, edited fills the frame. 0.64–0.70 screen shrinks into the phone display |
| 0.66–0.90 | **04 Ready to Go Live** | pulls back and rises to frame the phone | phone frame fades/scales in around the screen; yaw 35° → 0° by 0.80; low float; 0.80–0.86 "Ready to publish" ring draws to a tick with one soft pulse |
| 0.88–1.00 | **05 Contact** | drifts back and up | canvas opacity → 0.15 and CSS blur 6px; DOM contact section scrolls in under normal flow |

Sub-beat copy shown as a mono "beat ticker" (bottom-left): `02.1 Assemble`, `02.2 Transitions`, `02.3 Sound`, `02.4 Captions`, `02.5 Colour`, `02.6 Lock`.

### Camera keyframes (desktop, world units; floor y = 0)

Segments interpolate position and target with `easeInOutCubic`; fov interpolates linearly. Handheld drift: two-octave value noise, amplitude 0.015, period ~7 s. Pointer parallax ±0.05, damped.

| p | position | look-at | fov |
| --- | --- | --- | --- |
| 0.00 | (0, 2.45, 14.0) | (0, 1.95, 0) | 34 |
| 0.13 | (0, 2.05, 5.6) | (0, 2.00, 0) | 34 |
| 0.19 | (1.5, 3.0, 7.8) | (0, 1.75, 0) | 38 |
| 0.27 | (0.6, 2.3, 6.4) | (0, 1.35, 0) | 38 |
| 0.33 | (−0.3, 2.45, 6.6) | (0, 1.70, 0) | 38 |
| 0.39 | (−1.5, 2.6, 6.7) | (−0.6, 1.90, 0) | 38 |
| 0.44 | (0, 2.35, 7.2) | (0, 1.95, 0) | 37 |
| 0.50 | (0, 1.60, 5.8) | (0, 2.00, 0) | 36 |
| 0.62 | (0, 1.65, 5.4) | (0, 2.00, 0) | 36 |
| 0.72 | (0, 2.45, 7.6) | (0, 1.95, 0) | 36 |
| 0.88 | (0, 2.55, 7.1) | (0, 1.95, 0) | 36 |
| 1.00 | (0, 2.95, 9.6) | (0, 1.90, 0) | 38 |

Portrait viewports scale each `position − lookAt` vector by `max(1, k / aspect)` so vertical subjects keep the same framing; the S2 workspace uses a compact layout (no side panels on mobile).

### HeroScreen anchors (the clip as one object)

| p | anchor | centre | height (9:16) |
| --- | --- | --- | --- |
| ≤ 0.14 | studio screen | (0, 2.00, 0) | 3.20 |
| 0.19–0.42 | editor preview | (0, 2.45, −0.25) | 1.90 |
| 0.47–0.62 | transformation | (0, 2.00, 0) | 3.30 |
| ≥ 0.70 | phone display | phone local (0, 0, 0.07), phone at (0, 1.95, 0), yaw 35°→0° | 2.62 |

Between anchors, position, rotation (quaternion slerp) and scale interpolate with `easeInOutCubic`, so the clip visibly travels.

## 4. Assets

| Asset | Source | Use |
| --- | --- | --- |
| Main raw clip | Wikimedia Commons, "Festival d'été de Québec.webm" by Wilfredo Rodríguez, CC BY 3.0: crowd shot at 230.9–234.5 s, cropped 9:16, slowed to 8 s | raw for S1–S3 (event footage suits an events business) |
| B-roll | Same file, light-ring tunnel shot at 241–252 s | cutaways inside the sample edit |
| `raw.mp4/.webm` 1080×1920 + 720×1280 | trimmed, deliberately flat, no captions | reduced-motion / no-WebGL fallback |
| `edited.mp4/.webm` 1080×1920 + 720×1280 | ffmpeg from the same trim: grade, punch-ins, B-roll cutaways, burned-in captions | fallback + poster |
| `journey.mp4/.webm` (atlas) | `raw | edited | b-roll` side by side, 720×1280 per panel (2160×1280); mobile 480×854 per panel | the single video texture for the canvas: raw and edited are frame-locked by construction, one decoder |
| posters (`.jpg` + `.webp`) | first good frame of each | loader, fallback, LCP |

WebM (VP9) is produced alongside H.264 because Playwright's bundled Chromium has no H.264 decoder; the runtime picks by `canPlayType`.

Procedural geometry only: no GLB, so `gltf-transform` is not needed. Editor UI is drawn into `CanvasTexture`s (timeline 2048×512, grade 1024×1024, captions 1024×256), redrawn only when `p` changes inside S2.

All media lives in `/public/media/`; the pipeline is `scripts/build-assets.sh`; provenance in `LICENSES.md`.

## 5. Responsive and fallback plan

| Tier | Detection | Differences |
| --- | --- | --- |
| Desktop ≥ 1100px | width | everything; reflector floor; 260 dust motes; DPR ≤ 1.75 |
| Tablet 700–1099px | width | plain rough floor (no reflector), 120 motes, side panels narrower, fov +4 |
| Mobile < 700px | width | portrait framing, no reflector, no motes, 2 lights, mobile atlas (480×854 panels), DPR ≤ 1.25, side panels hidden |
| Reduced motion | `prefers-reduced-motion: reduce` | `StaticJourney`: no Lenis, no canvas; 5 stacked sections, posters + click-to-play |
| No WebGL / context lost | `WebGLRenderingContext` probe, `webglcontextlost` | `StaticJourney` with a one-line notice |

### Framing offset (added during build QA)

Where the viewport is too narrow for copy beside a centred subject, the camera's view window shifts (`setViewOffset`) while scene copy is visible (`COPY_VIS` in `timeline.ts`, shared with `SceneCopy`): aspect 0.9–1.5 slides the subject 16% right; portrait lifts it 15% and widens the view 14%. The camera path itself is unchanged, so every tier sees the same journey.

## 6. Copy (honest, from the PDF)

- 01: **Every Great Reel Starts With a Moment.** — "We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes, while your event is still running."
- 02: **Not Just Edited. Carefully Crafted.** — "Editors sit at the venue and cut while the event runs: colour, sound, captions and branding, finished for vertical screens."
- 03: **One Video. A Whole New Experience.** — labelled "Sample edit · same clip, before and after".
- 04: **Your Story. Ready for the Spotlight.** — "Delivered to your team or posted straight to your handles, while people are still in the room."
- 05: **Your Next Reel Starts Here.** — "Rates on request. Send us the event, the dates and how many reels you need, and we will send you a plan and a quote."

No testimonials, no invented stats, no fake social UI, no automatic-posting claims. The demo footage is always labelled as a sample.

## 7. Deviations from the brief (and why)

- **Scene 1 subject** is festival crowd footage, not a presenter. The earlier CC0 dance clips were replaced because they looked poor. No clearly licensed presenter clip was reachable (Pexels/Pixabay block scripted access), and event footage matches what this business films.
- **S1→S2 entry** (round 3, replacing the push-through zoom): one continuous shot with no cut, flash or blur. Between p 0.085 and 0.175 the studio props and beam dissolve and the camera eases back and up. The clip lifts off the studio monitor and glides along a soft arc, with a slight swing, into the editor's preview monitor. The timeline desk rises into place around it (0.105–0.17), then editing starts with the Assemble beat at 0.19. Ranges are in `timeline.ts` (`HANDOFF`).
- **End of S2**: the preview bypasses its live effects (an editor's A/B compare) as it scales up, so S3 can honestly begin from raw.
- **Scene 02 copy** appears beside the screen during its flight into the preview (p 0.145–0.235), before the side panels land, instead of over the workspace, where it collided with the UI in QA.
- **Phone build**: the phone body is constructed around the travelling screen (same pose, scaled) so the two always line up mid-transition.
- **WebM size**: VP9 encodes overshoot the ~4 MB clip budget (journey.webm 5.3 MB, raw-1080.webm 4.3 MB, edited-1080.webm 4.1 MB). Browsers with H.264 get the MP4 (journey.mp4 4.2 MB); WebM is only the fallback. The 1080p single clips are not loaded at runtime.
- **Form**: there is no server endpoint to reuse; the WhatsApp/mailto contract from DISCOVERY.md is preserved and gains inline validation, a pending state and a popup-blocked error state.
- **Phone (S4)** (round 3, "make the phone look real"): the body is a modern 19.5:9 handset, no longer the 9:16 clip with a border. It has an extruded rounded outline with a curved metal side profile, a thin bezel, antenna lines, side buttons, a glass back and a rear camera module. The 9:16 clip fills the display width, the way a reels app shows it. Above it is a status bar (time, dynamic island, signal, wifi, battery) and below it a generic app nav bar and home indicator. Generic action icons (like, comment, share, more) and a progress bar sit over the clip. They show no counts and no handle, so nothing is invented. The phone body and its UI come on together at p 0.638–0.652, as the monitor bezel fades, and a faint glass sheen moves as the phone turns. `PHONE_SCREEN_H` is now 2.3, so the taller body still fits the frame.
- **Scene 03 payoff** (round 4):
  - **Raw side.** It is deliberately rough: desaturated, flat, slightly cool, soft focus, with a handheld shake, and no punch-ins (`uRough`, active p 0.445–0.645 only).
  - **Divider.** It appears at the centre, swings to the right edge (full raw), then sweeps right to left across the whole screen (`SPLIT`, `splitAt`).
  - **Chips.** They light one at a time as the divider passes the matching change (`CHIP_AT`).
  - **Payoff.** A sharp diagonal streak, then a soft ring pulse.
  - **Hold.** A scroll→p time warp (`WARP` in `timeline.ts`) gives Scene 03 40% of the scroll, against 20% before. The spacer is 1400vh, so the other scenes keep about the same scroll length.
- **Scene 01 opening** (round 4):
  - **Sequence.** After the loader, the lights come on one by one: rim, key, ring light, then the beam. The monitor powers on with a short flicker and shows REC and a running timecode. The headline reveals behind a mask, line by line. Lines are measured at runtime, so this works at any wrap width (`INTRO`, `introTime`, `html.intro-go`).
  - **Monitor.** It is 40% larger (h 4.48, was 3.2) and the camera keys moved back to fit.
  - **Light.** The floor spill is tinted with the clip's average colour, sampled every 0.25 s. The ring light has a lens glow, which is hidden on phones, where the stand sits at the frame edge.
- **One phone, start to finish** (round 5): the clip is on the same realistic phone in Scene 01 (camera app, filming: REC, timecode, a PHOTO / VIDEO / PORTRAIT selector, a record button) and in Scene 04 (reels app). The old monitor frame is used only in the edit room and on the comparison screen. In the hand-off, the phone fades as the clip lifts off it (`HANDOFF.phoneOut`) and the monitor frame forms around the clip (`HANDOFF.monitorIn`). Polish: the front glass runs edge to edge with a thin black border around the display, then a natural-titanium frame curves away and catches the studio lights. The phone also has a glossy sheen and titanium buttons. The Scene 01 clip is 3.85 tall (the whole phone about 4.8), and the camera keys were refit so it stays clear of the nav.
