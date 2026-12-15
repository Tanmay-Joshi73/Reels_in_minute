# Tuning

Every config value added during the audit fixes (P0 and P1), where it lives, what it does and the range that is safe to try. Progress values (`p`) are master story progress, 0 to 1 (see `CHAPTERS` in `src/journey/timeline.ts`).

## Scroll and pacing — `src/components/motion/scrollSettings.ts`

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `STORY_SCROLL_LEAD` | `1.25` | How far (in viewport heights) the scroll may run ahead of the story. Wheel input past it is absorbed; touch momentum stops there. Stops one hard flick from carrying the story through a chapter. Steady scrolling leads by at most ~0.9, so values above 1 never slow a normal scroll. `0` turns the cap off. | `1.0`–`2.0`. Below 1.0 a fast steady scroll starts to feel held back; above 2.0 a flick skips most of the shorter chapters again. |
| `JUMP_CUT.maxTravelChapters` | `1` | Nav jumps further than this many chapters cut through a dark cover instead of fast-forwarding the story. | `0`–`2`. `0` cuts on every jump. |
| `JUMP_CUT.fadeIn` / `hold` / `fadeOut` | `0.22` / `0.06` / `0.45` s | Timing of that cover. | Fade in `0.15`–`0.35`, out `0.3`–`0.7`. Shorter fade-ins read as a flash; keep the whole cut under ~1 s. |
| `JUMP_CUT.colour` | `#0e0e10` | Cover colour (page ink). | Keep dark: a light cover is a flash. |
| `FILM_GRAIN.idleFps` | `12` | Grain refresh rate while the page is at rest (the light leak still follows every frame). | `8`–`24`. |
| `FILM_GRAIN.sleepFrom` | `0.97` | Past this progress a resting page stops redrawing the grain layer entirely; scroll wakes it. | `0.95`–`1`. |
| `PROOF_MAX_VIDEOS` | `{ mobile: 1, tablet: 2, desktop: 2 }` | Reels the Proof wall may decode at once. With `1`, the front orbit reel takes over from the lead phone while it is in front. Two at once cost mobile about a fifth of its frames. | `1`–`2` per tier. |

## Story timeline — `src/journey/timeline.ts`

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `stageOpacity(p)` / `STAGE_HIDDEN` | `0.002` | Opacity of the 3D stage at `p`, in one place. Below `STAGE_HIDDEN` the canvas skips drawing and its clip pauses. | `0.001`–`0.01`. |
| `RIPPLE_LOGOS.at` | `0.72` | Top edge of the "Trusted by" logo strip at `RIPPLE_LOGOS_START`, as a fraction of the viewport height. | `0.6`–`0.85`. |
| `RIPPLE_LOGOS.travel` | `29.3` | Viewport heights the strip rises per unit of scroll distance (the desktop scroll rate, so every device matches desktop). | `25`–`35`. |
| `RIPPLE_LOGOS.safeTop` / `fade` | `64` / `140` px | The strip has fully faded `safeTop` px from the top (under the header) and fades over `fade` px below that. | `safeTop` = header height (`56`–`80`); `fade` `80`–`200`. |
| `CRAFT_AFTERGLOW.fadeIn` / `fadeOut` | `[0.345, 0.372]` / `[0.53, 0.6]` | When the black hole's finale pink and blue linger behind the filmstrip. | Start no earlier than `BINARY_HOLE.fadeOut[0]`; end by `0.62`, when the stage is fully in. |
| `CRAFT_AFTERGLOW.strength` | `0.55` | Peak opacity of the afterglow. | `0.3`–`0.8`. Above that it starts to tint the clip. |
| `CRAFT_AFTERGLOW.drift` | `6` | Horizontal drift across the window, % of width. | `0`–`10`. |

## Black hole — `src/journey/scenes/binaryHoleConfig.ts`

`BINARY_HOLE_PACING` in `src/journey/timeline.ts` sets the scroll speed cap from the laptop dive to the rebuilt frame. The laptop dive runs at 1.8× until the preview starts handing off to the tunnel, then eases back to the base rate by the first tunnel frame. The finale still eases to 85% of the base rate over about 0.7 seconds. The playhead can still pause and reverse with the scroll. Chapter navigation uses its own travel timing.

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `POST.whiteOut` | `0.6` | Peak white-out while passing through the centre. Kept below full white. | `0.3`–`0.7`. Re-run the flash check above 0.6. |
| `SAFETY.attack` / `hold` / `release` | `0.14` / `0.08` / `0.5` s | Shape of the timed flash envelope that plays once the scroll crosses the pass-through, whatever the scroll speed. | Keep `attack` ≥ `0.1` and `release` ≥ `0.4`: sharper edges count as flashes. |
| `SAFETY.refractory` | `1.2` s | Minimum time between two envelopes, so a scrub cannot strobe them. | `≥ 1.0` (WCAG 2.3.1 allows 3 flashes/s; this keeps it at 1). |
| `SAFETY.flashRise` / `flashFall` | `2.2` / `1.6` per s | Slew limit when the scroll is parked inside the window. | `1`–`3`. |
| `SAFETY.speedCalm` / `speedFast` | `5` / `16` | Tunnel speed range over which "racing" ramps from 0 to 1. | Keep `speedFast` ≥ 2 × `speedCalm`. |
| `SAFETY.nearFade` / `nearDim` | `4.5` / `0.85` | While racing, pieces within `nearFade` units of the camera dim by up to `nearDim`. | `nearFade` `3`–`6`; `nearDim` `0.6`–`0.9`. |
| `SAFETY.fastBloom` | `0.5` | Bloom multiplier at full racing speed. | `0.4`–`0.8`. |
| `HOLE_MOUNT.before` / `after` | `0.05` / `0.05` | The hole's renderer exists only this far before `BINARY_HOLE.zoom` starts and after `fadeOut` ends; mounting starts its async shader compile. | `0.03`–`0.08`. Too small and the compile is not done when the dive starts. |
| `HOLE_MOUNT.hysteresis` | `0.01` | Extra band before unmounting, so hovering at the edge does not remount. | `0.005`–`0.02`. |

## Component constants (not shared, kept next to their code)

| Name | File | Default | What it does |
|---|---|---|---|
| `CHASSIS_MOUNT` | `scenes/MomentLaptopChassis.tsx` | `[0.105, 0.39]` | Progress band in which the laptop model's canvas exists (its WebGL context is released outside it). |
| `DIVE_CHROME_FADE` | `scenes/Scene03Moment.tsx` | `[0.3, 0.75]` | Dolly progress over which the editor's panels, timeline and laptop body fade, leaving only the preview at full zoom. |

## Colour — `app/globals.css`

| Name | Value | Use |
|---|---|---|
| `--color-tally-text` | `#ff5a5f` | Tally red for text on dark backgrounds (6.3:1 on ink). `--color-tally` (`#e0262c`, 4.1:1) stays for fills, dots, rings and focus outlines. Do not use `text-tally` for small text. |

## Phase 4 upgrades — `src/journey/upgrades.ts`

Every upgrade has one switch in `UPGRADES`. `enabled: false` turns it off. `low: false` turns it off on the low quality tier: phones, or any device once the 3D stage's frame rate declined (`journey.quality`). `motion: true` turns it off under `prefers-reduced-motion`. That's a backstop, since reduced motion already gets the static story.

| Flag | Default (low tier) | What it does |
|---|---|---|
| `sound` | on (on) | Procedural sound bed once the visitor turns sound on. Sound stays off by default. |
| `contextualCta` | on (on) | The header button takes each chapter's copy and glow. |
| `bookingDrawer` | on (on) | Book a shoot opens the form in a drawer instead of jumping to the end. |
| `endState` | on (on) | Replay / See the work / Book after the story. |
| `magnetic` | on (off) | Magnetic pull, pointer glow and press feedback on the header controls. |
| `colourScript` | on (off) | Per-chapter grade on the frame edges and the 3D background. |
| `horizonPulse` | on (on) | One soft core swell as the black hole's polygon forms. |
| `bulletTime` | on (on) | Press and hold during the fall to slow time. |
| `easterEgg` | on (on) | Type `rim` or triple-tap the black hole to swap its palette. |
| `shortcuts` | on (on) | Alt+↓ / Alt+↑ jump between chapters. |
| `tilt` | on (on) | Device tilt steers the parallax on touch devices. |
| `idleLife` | on (off) | The 3D stage keeps breathing at a low frame rate while the scroll rests. |

### Sound — `src/journey/soundConfig.ts`

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `SOUND.volume` / `maxGain` | `0.6` / `0.12` | Default slider position, and the gain at full volume. | `maxGain` `0.05`–`0.2`. Above that, the compressor starts pumping. |
| `SOUND.fadeIn` / `fadeOut` / `duck` | `0.8` / `0.45` / `0.25` s | Fade on toggle, and the duck when the tab is hidden. | `0.2`–`1.5` s. Keep above 0.1 s or toggling clicks. |
| `SOUND.follow` | `0.35` s | How fast the mix follows the story. | `0.15`–`0.8`. |
| `SOUND.beat` | `0.5` s | Thump interval (120 BPM). | `0.4`–`0.75`. |
| `SOUND.drone` | 55 Hz, filter 180→900 Hz | Drone pitch and how far its filter opens with depth. | `hz` `40`–`80`; `filterTo` ≤ `1500`. |
| `SOUND.ticks` | 0→22 /s, level `0.18` | Bit ticks while the frame decodes, rate by scroll speed. | `max` ≤ `30`; level `0.05`–`0.3`. |
| `SOUND.riser` | 300→2600 Hz, `0.5` | Band-pass sweep through the fall. | `to` ≤ `4000`. |
| `SOUND.whooshLevel` / `chimeLevel` | `0.9` / `0.35` | One-shots at the pass-through and at Book. | `0.2`–`1`. |
| `SOUND_MIX` | per chapter | Crowd / beat / drone level at each story point (linear between stops). | `0`–`1` each. |

### Colour script — `src/journey/colourScript.ts`

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `COLOUR_SCRIPT[chapter].glow` | per chapter | Accent: CTA glow and the faint wash at the bottom of the frame. | Any hue; keep it saturated and light. |
| `COLOUR_SCRIPT[chapter].grade` | near-black tints | Edge grade and 3D background/fog. | Keep each channel ≤ `0x20`: lighter grades lift the blacks and cut text contrast. |
| `COLOUR_SCRIPT[chapter].cta` | copy | Header button label (phones always show "Book a shoot"). | ≤ 20 characters, or the button grows for every chapter. |
| `COLOUR_BLEND` | `0.012` | Progress either side of a chapter start over which colours blend. | `0.005`–`0.03`. |

### Controls — `src/components/motion/scrollSettings.ts`

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `MAGNETIC.radius` | `56` px | Reach from the control's edge. | `30`–`90`. |
| `MAGNETIC.pull` / `max` | `0.22` / `7` px | Share of the pointer offset followed, and the cap. | `pull` `0.1`–`0.35`; `max` ≤ `10` (more and it reads as broken layout). |
| `MAGNETIC.ease` | `0.18` | Per-frame easing toward the target. | `0.1`–`0.3`. |
| `IDLE_LIFE.fps` | `20` | Frame rate of the resting 3D stage. | `12`–`30`. Each frame costs a full stage render. |
| `IDLE_LIFE.breathe` | `0.025` | Camera breath amplitude (world units). | `0`–`0.05`. |
| `TILT.range` / `strength` | `22°` / `0.8` | Tilt for full parallax, and its strength. | `range` `15`–`35`; `strength` `0.3`–`1`. |

### Black hole — `src/journey/scenes/binaryHoleConfig.ts`

| Name | Default | What it does | Safe range |
|---|---|---|---|
| `HORIZON.pulse` / `zoom` | `1.2` / `0.02` | Extra core glow, and the lean-in, at the horizon pulse. | `pulse` ≤ `2`; `zoom` ≤ `0.04`. Re-run the flash check if raised. |
| `HORIZON.attack` / `release` / `refractory` | `0.12` / `0.9` / `1.5` s | Envelope of the pulse, and the minimum gap between pulses. | Keep `attack` ≥ `0.1` and `refractory` ≥ `1`. |
| `LENS.calm` / `fast` | `0.75` / `1.6` | Dispersion at rest and at full scroll speed. | `calm` `0.5`–`1`; `fast` ≤ `2`. |
| `BULLET_TIME.scale` | `0.18` | Story and black hole clock while held. | `0.1`–`0.5`. |
| `BULLET_TIME.ease` | `5` /s | How fast it slows and recovers. | `2`–`8`. |
| `BULLET_TIME.touchHoldMs` | `260` | Touch must hold still this long before slowing, so scrolling never triggers it. | `200`–`500`. |
| `BULLET_TIME.blur` / `glow` | `0.12` / `0.6` | Extra zoom blur and core glow at full slow-down. | `blur` ≤ `0.2`; `glow` ≤ `1`. |
| `EASTER_EGG.word` / `taps` / `tapMs` | `rim` / `3` / `650` ms | The typed word, or taps within a window, that swap the palette. | `word` 3+ letters (no single-key shortcuts). |
