"use client";

import { useEffect, useRef, type RefObject } from "react";
import Image from "next/image";
import { clamp, lerp, ramp, smooth } from "../math";
import { EDIT_HANDOFF_END, EDIT_HANDOFF_START, FILM_TRANSFER_START } from "../timeline";
import { journey, subscribe } from "../store";
import {
  CAMERA_DAMPING,
  CARD_DEPTH_PX,
  CARD_FAN_DEGREES,
  CARD_TILT_DEGREES,
  CARD_VELOCITY_SPREAD,
  MOBILE_MOTION_STRENGTH,
  POINTER_PARALLAX_DEGREES,
  POINTER_PARALLAX_SHIFT,
  VELOCITY_REFERENCE,
} from "@/src/components/motion/scrollSettings";
import "./Scene04Handoff.css";

// Cards either side of the hero. A card with a `reel` plays /media/reels/<reel>.mp4 (poster
// /media/reels/<reel>.webp) instead of showing its still.
const STILLS: { position: number; source: string; reel?: string }[] = [
  { position: -2, source: "stage", reel: "concert" },
  { position: -1, source: "crowd", reel: "kartx-tvs" },
  { position: 1, source: "reaction", reel: "india-ev-show" },
  // The last card flies on into the comparison screen (Scene06FilmTransfer plays the same reel).
  { position: 2, source: "lights", reel: "caffeine-addict" },
];

const PITCH = 0.91; // card spacing as a fraction of the hero width

// Reel carousel: once the row has assembled it starts on the first card and, on a timer, holds each
// card for REEL_HOLD seconds, then glides to the next one over REEL_MOVE seconds, ending on the last.
const FIRST_CARD = -2;
const LAST_CARD = 2;
const REEL_HOLD = 3.5;
const REEL_MOVE = 0.8;
// Portrait phones show the cards as one column, top to bottom: the laptop's frame first, then the
// reels in row order, so every next card rises from below. Returns the card's slot in that column.
const stackSlot = (position: number) => (position === 0 ? 0 : position < 0 ? position + 3 : position + 2);

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Card position at the centre of the row, `seconds` after the row assembled. */
function focusAt(seconds: number) {
  const step = Math.floor(seconds / (REEL_HOLD + REEL_MOVE));
  const within = seconds - step * (REEL_HOLD + REEL_MOVE);
  const glide = within > REEL_HOLD ? easeInOut((within - REEL_HOLD) / REEL_MOVE) : 0;
  return Math.min(LAST_CARD, FIRST_CARD + step + glide);
}

// Overshoot-and-settle easing for the card entrance.
const easeOutBack = (t: number) => {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

export function Scene04Handoff({ videoRef, row, transferCard }: {
  videoRef: RefObject<HTMLVideoElement | null>;
  row: { progress: number };
  transferCard: RefObject<HTMLDivElement | null>;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLCanvasElement>(null);
  const heroCardRef = useRef<HTMLDivElement>(null);
  const stillRefs = useRef<(HTMLDivElement | null)[]>([]);
  const reelRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    const hero = heroRef.current;
    const heroCard = heroCardRef.current;
    const context = hero?.getContext("2d");
    if (!root || !hero || !heroCard || !context) return;

    const cards: { position: number; el: HTMLDivElement }[] = [];
    const reels: { position: number; video: HTMLVideoElement; playing: boolean }[] = [];
    STILLS.forEach(({ position }, index) => {
      const el = stillRefs.current[index];
      if (el) cards.push({ position, el });
      const reel = reelRefs.current[index];
      if (reel) reels.push({ position, video: reel, playing: false });
    });
    cards.push({ position: 0, el: heroCard });

    const video = videoRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let active = false;
    let capturedTime = -1;
    let renderedWidth = 0;
    let renderedVertical: boolean | null = null;
    let vertical = false;
    let raf = 0;
    let last = 0;

    // p = journey progress, target = raw scrub, scrub/vel/px/py = smoothed values,
    // focus = card position at the centre, heldSince = when the carousel timer started (-1: not yet)
    const state = { p: 0, target: 0, scrub: 0, vel: 0, px: 0, py: 0, tx: 0, ty: 0, focus: FIRST_CARD, heldSince: -1 };

    // The carousel runs once the row has assembled and restarts from the first card if the
    // visitor scrolls back above it. Captures (journey.freeze) always show the first card.
    const advance = (now: number) => {
      const assembled = smooth(state.p, 0.367, 0.396);
      if (journey.freeze || assembled < 0.5) {
        state.heldSince = -1;
        state.focus = FIRST_CARD;
        return;
      }
      if (assembled >= 0.98 && state.heldSince < 0) state.heldSince = now;
      if (state.heldSince >= 0) state.focus = focusAt((now - state.heldSince) / 1000);
    };

    // Only the reel at the centre plays, from its start each time it arrives there.
    const syncReels = () => {
      for (const reel of reels) {
        // The carousel's focus runs FIRST_CARD..LAST_CARD; on phones that is a slot in the column.
        const at = vertical ? stackSlot(reel.position) + FIRST_CARD : reel.position;
        const want = active && !journey.freeze && Math.abs(state.focus - at) < 0.5;
        if (want === reel.playing) continue;
        reel.playing = want;
        if (want) {
          reel.video.preload = "auto";
          reel.video.currentTime = 0;
          void reel.video.play().catch(() => {});
        } else {
          reel.video.pause();
        }
      }
    };

    const capture = () => {
      if (!active || !video || video.readyState < 2 || video.seeking || capturedTime === video.currentTime) return;
      capturedTime = video.currentTime;
      context.filter = "saturate(1.2) contrast(1.15)";
      context.drawImage(video, 0, 0, hero.width, hero.height);
    };
    video?.addEventListener("seeked", capture);

    // Visibility and fade of the whole scene. Returns whether the scene is on screen.
    // The row's reels (small clips) start downloading as the editor scene ends, so each one is ready
    // to play the moment its card reaches the centre instead of showing its poster first.
    let reelsFetched = false;
    const sync = () => {
      const p = state.p;
      if (!reelsFetched && p >= 0.3) {
        reelsFetched = true;
        for (const reel of reels) {
          reel.video.preload = "auto";
          if (reel.video.readyState === 0 && reel.video.networkState !== HTMLMediaElement.NETWORK_LOADING) reel.video.load();
        }
      }
      const reveal = smooth(p, EDIT_HANDOFF_START, 0.37);
      const sweep = smooth(p, 0.399, EDIT_HANDOFF_END);
      const opacity = reveal * (1 - sweep);
      if (!opacity && !active) return false;
      active = opacity > 0;
      root.style.visibility = active ? "visible" : "hidden";
      root.style.opacity = String(opacity);
      return active;
    };

    const render = () => {
      if (!video) return;
      capture();

      const { p, scrub, vel, px, py } = state;
      const stage = root.getBoundingClientRect();
      const source = video.getBoundingClientRect();
      const sweep = smooth(p, 0.399, EDIT_HANDOFF_END);
      const lift = smooth(p, EDIT_HANDOFF_START, 0.377);
      const assemble = smooth(p, 0.367, 0.396);
      // Portrait phones stack the reels vertically: every card full size, the next one rising from
      // below, and the finished row sweeping up into the comparison scene. Wider screens keep the row.
      vertical = stage.width < 768 && stage.height > stage.width;
      const heroWidth = vertical
        ? Math.min(stage.width * 0.86, stage.height * 0.72 * 9 / 16)
        : Math.min(stage.width * 0.31, stage.height * 0.34, 310);
      const strength = stage.width < 768 ? MOBILE_MOTION_STRENGTH : 1;
      const fx = reduced ? 0 : strength;
      const pitch = vertical ? heroWidth * 16 / 9 * 1.06 : heroWidth * PITCH;
      const half = stage.width / 2;
      const midY = stage.height * (vertical ? 0.53 : 0.51);

      if (heroWidth !== renderedWidth || vertical !== renderedVertical) {
        root.toggleAttribute("data-vertical", vertical);
        root.style.setProperty("--rail-height", `${(heroWidth * 16 / 9) * 0.82}px`);
        root.style.setProperty("--rail-width", `${heroWidth * 1.14}px`);
        root.style.setProperty("--card-w", `${heroWidth}px`);
        for (const { position, el } of cards) {
          const ratio = vertical || position === 0 ? 1 : Math.abs(position) > 1 ? 0.71 : 0.85;
          el.style.width = `${heroWidth * ratio}px`;
        }
        renderedWidth = heroWidth;
        renderedVertical = vertical;
      }

      // Centre the focused card; while the row assembles it glides from the hero to the first card.
      const slide = (vertical ? state.focus - FIRST_CARD : state.focus) * pitch * assemble * (1 - sweep);
      const x = lerp(source.left + source.width / 2 - stage.left, half, lift) - (vertical ? 0 : sweep * stage.width * 0.56 + slide);
      const y = lerp(source.top + source.height / 2 - stage.top, midY, lift) - (vertical ? sweep * stage.height * 0.62 + slide : 0);
      const width = lerp(source.width, heroWidth, lift);

      const speed = Math.abs(vel);
      const spread = 1 + speed * CARD_VELOCITY_SPREAD * fx;
      const parallaxY = (1 - scrub * 2) * 8 * fx;

      for (const { position, el } of cards) {
        const isHero = position === 0;
        const outer = Math.abs(position) > 1;
        const appearRaw = isHero ? assemble : smooth(p, outer ? 0.372 : 0.363, outer ? 0.395 : 0.383);
        const appear = isHero ? 1 : easeOutBack(appearRaw);
        const cardWidth = vertical ? heroWidth : heroWidth * (isHero ? 1 : outer ? 0.71 : 0.85);

        // Along the row's axis: x on wide screens, y on portrait phones.
        const axisBase = vertical ? y : x;
        const axisMid = vertical ? midY : half;
        const drift = (1 - appear) * Math.sign(position) * heroWidth * (vertical ? 0.9 : 0.52);
        const lag = vel * Math.abs(position) * heroWidth * 0.035 * fx;
        // Phones: each card waits in its slot below and rises a little as it appears.
        const center = vertical
          ? axisBase + stackSlot(position) * pitch * spread + (1 - appear) * pitch * 0.35 + lag
          : axisBase + position * pitch * appear * spread + drift + lag;

        const signed = (center - axisMid) / pitch;
        const dist = clamp(Math.abs(center - axisMid) / pitch, 0, 2) * (isHero ? assemble : 1);
        const focus = 1 - clamp(dist, 0, 1);

        const tilt = clamp(-signed, -2, 2) * CARD_TILT_DEGREES * fx - sweep * 16 * fx;
        const fan = vertical ? 0 : clamp(signed, -2, 2) * CARD_FAN_DEGREES * fx;
        const entryZ = isHero ? Math.sin(lift * Math.PI) * -5 : (1 - appear) * position * (vertical ? 3 : 6);
        const entryY = isHero || vertical ? 0 : (1 - appear) * (outer ? 48 : -35);
        const shiftX = px * heroWidth * POINTER_PARALLAX_SHIFT * (1 - dist * 0.35) * fx;
        // Portrait: cards tip back as they pass above or below the centre instead of turning sideways.
        const rotX = vertical ? -tilt * 0.8 : -py * POINTER_PARALLAX_DEGREES * fx;
        const rotY = vertical ? 0 : tilt + px * POINTER_PARALLAX_DEGREES * fx;
        const z = -dist * CARD_DEPTH_PX * fx;
        const scale =
          (isHero ? width / heroWidth : 1) *
          (1 - dist * (vertical ? 0.1 : 0.15)) *
          (1 + (isHero ? speed * 0.02 * fx : 0)) *
          (1 - sweep * 0.08);

        const cardX = vertical ? x : center;
        const cardY = vertical ? center : y + entryY;
        const leave = position === 2 ? smooth(p, FILM_TRANSFER_START, FILM_TRANSFER_START + 0.006) : 0;
        el.style.opacity = String((isHero ? 1 : appearRaw) * (1 - dist * 0.14) * (1 - leave));
        el.style.zIndex = String(10 - Math.round(dist * 4));
        el.style.transform =
          `translate3d(${cardX - cardWidth / 2 + (vertical ? 0 : shiftX)}px, ${cardY - (cardWidth * 8) / 9}px, ${z}px) ` +
          `rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${fan + entryZ}deg) scale(${scale})`;

        el.style.setProperty("--dim", (dist * 0.3).toFixed(3));
        el.style.setProperty("--focus", focus.toFixed(3));
        const sheenAt = vertical ? center / stage.height : center / stage.width;
        el.style.setProperty("--sheen", `${(lerp(-60, 160, clamp(sheenAt, 0, 1)) + vel * 50).toFixed(1)}%`);
        if (!isHero) {
          el.style.setProperty("--film-parallax", `${(parallaxY + (vertical ? -signed * 5 * fx : 0)).toFixed(2)}%`);
          el.style.setProperty("--film-px", `${(vertical ? 0 : -signed * 5 * fx).toFixed(2)}%`);
        }
      }

      root.style.setProperty("--film-assembly", assemble.toFixed(3));
      root.style.setProperty("--film-sweep", `${lerp(112, -12, sweep)}%`);
      // The vertical rail stays centred and scrolls its perforations with the cards instead.
      root.style.setProperty("--rail-x", `${x}px`);
      root.style.setProperty("--rail-y", `${vertical ? y + slide : y}px`);
      root.style.setProperty("--rail-shift", `${-scrub * heroWidth * 0.5 - (vertical ? slide : 0)}px`);
      root.style.setProperty("--glow", (assemble * (0.6 + speed * 0.4)).toFixed(3));
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const snap = journey.freeze;
      const k = (rate: number) => (snap ? 1 : 1 - Math.exp(-rate * dt));

      const v = snap || reduced ? 0 : clamp(journey.velocity / VELOCITY_REFERENCE, -1, 1);
      state.scrub += (state.target - state.scrub) * k(CAMERA_DAMPING);
      state.vel += (v - state.vel) * k(7);
      state.px += (state.tx - state.px) * k(4.5);
      state.py += (state.ty - state.py) * k(4.5);

      if (!sync()) {
        last = 0;
        syncReels();
        return;
      }
      advance(now);
      syncReels();
      render();

      const carouselRunning = state.heldSince >= 0 && state.focus < LAST_CARD;
      const settled =
        !carouselRunning &&
        Math.abs(state.target - state.scrub) < 5e-4 &&
        Math.abs(state.vel - v) < 2e-3 &&
        Math.abs(state.tx - state.px) < 1e-3 &&
        Math.abs(state.ty - state.py) < 1e-3;
      if (!settled) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const unsubscribe = subscribe((p) => {
      state.p = p;
      state.target = journey.freeze ? ramp(p, EDIT_HANDOFF_START, EDIT_HANDOFF_END) : row.progress;
      if (journey.freeze) {
        // Deterministic output for captures: no smoothing, no pointer, no velocity.
        state.scrub = state.target;
        state.vel = state.px = state.py = state.tx = state.ty = 0;
        advance(0);
        if (sync()) render();
        syncReels();
        return;
      }
      if (sync()) wake();
      else syncReels();
    });

    const onResize = () => {
      if (!sync()) return;
      if (journey.freeze) render();
      else wake();
    };
    const onPointer = (event: PointerEvent) => {
      if (!finePointer || reduced) return;
      state.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      state.ty = (event.clientY / window.innerHeight - 0.5) * 2;
      if (active) wake();
    };
    const onLeave = () => {
      state.tx = 0;
      state.ty = 0;
      if (active) wake();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      unsubscribe();
      cancelAnimationFrame(raf);
      video?.removeEventListener("seeked", capture);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("mouseleave", onLeave);
      for (const reel of reels) reel.video.pause();
    };
  }, [row, videoRef]);

  return (
    <div ref={rootRef} className="rim-edit-handoff" aria-hidden="true">
      <div className="rim-film-glow" />
      <div className="rim-film-rail" />
      <div className="rim-film-cards" data-scroll-velocity>
        {STILLS.map(({ source, reel }, index) => (
          <div
            key={source}
            ref={(element) => {
              stillRefs.current[index] = element;
              if (source === "lights") transferCard.current = element;
            }}
            className="rim-film-card rim-film-still"
          >
            {reel ? (
              <video
                ref={(element) => { reelRefs.current[index] = element; }}
                src={`/media/reels/${reel}.mp4`}
                poster={`/media/reels/${reel}.webp`}
                muted
                loop
                playsInline
                preload="none"
              />
            ) : (
              <Image src={`/media/filmstrip/${source}.webp`} alt="" fill loading="eager" sizes="(max-width: 700px) 26vw, 270px" />
            )}
          </div>
        ))}
        <div ref={heroCardRef} className="rim-film-card rim-film-hero">
          <canvas ref={heroRef} width={360} height={640} />
        </div>
      </div>
      <div className="rim-film-grain" />
    </div>
  );
}