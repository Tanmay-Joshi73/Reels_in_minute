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

const STILLS = [
  { position: -2, source: "stage" },
  { position: -1, source: "crowd" },
  { position: 1, source: "reaction" },
  { position: 2, source: "lights" },
];

const PITCH = 0.91; // card spacing as a fraction of the hero width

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

  useEffect(() => {
    const root = rootRef.current;
    const hero = heroRef.current;
    const heroCard = heroCardRef.current;
    const context = hero?.getContext("2d");
    if (!root || !hero || !heroCard || !context) return;

    const cards: { position: number; el: HTMLDivElement }[] = [];
    STILLS.forEach(({ position }, index) => {
      const el = stillRefs.current[index];
      if (el) cards.push({ position, el });
    });
    cards.push({ position: 0, el: heroCard });

    const video = videoRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let active = false;
    let capturedTime = -1;
    let renderedWidth = 0;
    let raf = 0;
    let last = 0;

    // p = journey progress, target = raw scrub, scrub/vel/px/py = smoothed values
    const state = { p: 0, target: 0, scrub: 0, vel: 0, px: 0, py: 0, tx: 0, ty: 0 };

    const capture = () => {
      if (!active || !video || video.readyState < 2 || video.seeking || capturedTime === video.currentTime) return;
      capturedTime = video.currentTime;
      context.filter = "saturate(1.2) contrast(1.15)";
      context.drawImage(video, 0, 0, hero.width, hero.height);
    };
    video?.addEventListener("seeked", capture);

    // Visibility and fade of the whole scene. Returns whether the scene is on screen.
    const sync = () => {
      const p = state.p;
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
      const heroWidth = Math.min(stage.width * 0.31, stage.height * 0.34, 310);
      const strength = stage.width < 768 ? MOBILE_MOTION_STRENGTH : 1;
      const fx = reduced ? 0 : strength;
      const pitch = heroWidth * PITCH;
      const half = stage.width / 2;

      if (heroWidth !== renderedWidth) {
        root.style.setProperty("--rail-height", `${(heroWidth * 16 / 9) * 0.82}px`);
        root.style.setProperty("--card-w", `${heroWidth}px`);
        for (const { position, el } of cards) {
          const ratio = position === 0 ? 1 : Math.abs(position) > 1 ? 0.71 : 0.85;
          el.style.width = `${heroWidth * ratio}px`;
        }
        renderedWidth = heroWidth;
      }

      const slide = smooth(scrub, 0.3, 0.86) * assemble * (1 - sweep) * heroWidth * 1.6;
      const x = lerp(source.left + source.width / 2 - stage.left, half, lift) - sweep * stage.width * 0.56 - slide;
      const y = lerp(source.top + source.height / 2 - stage.top, stage.height * 0.51, lift);
      const width = lerp(source.width, heroWidth, lift);

      const speed = Math.abs(vel);
      const spread = 1 + speed * CARD_VELOCITY_SPREAD * fx;
      const parallaxY = (1 - scrub * 2) * 8 * fx;

      for (const { position, el } of cards) {
        const isHero = position === 0;
        const outer = Math.abs(position) > 1;
        const appearRaw = isHero ? assemble : smooth(p, outer ? 0.372 : 0.363, outer ? 0.395 : 0.383);
        const appear = isHero ? 1 : easeOutBack(appearRaw);
        const cardWidth = heroWidth * (isHero ? 1 : outer ? 0.71 : 0.85);

        const drift = (1 - appear) * Math.sign(position) * heroWidth * 0.52;
        const lag = vel * Math.abs(position) * heroWidth * 0.035 * fx;
        const center = x + position * pitch * appear * spread + drift + lag;

        const signed = (center - half) / pitch;
        const dist = clamp(Math.abs(center - half) / pitch, 0, 2) * (isHero ? assemble : 1);
        const focus = 1 - clamp(dist, 0, 1);

        const tilt = clamp(-signed, -2, 2) * CARD_TILT_DEGREES * fx - sweep * 16 * fx;
        const fan = clamp(signed, -2, 2) * CARD_FAN_DEGREES * fx;
        const entryZ = isHero ? Math.sin(lift * Math.PI) * -5 : (1 - appear) * position * 6;
        const entryY = isHero ? 0 : (1 - appear) * (outer ? 48 : -35);
        const shiftX = px * heroWidth * POINTER_PARALLAX_SHIFT * (1 - dist * 0.35) * fx;
        const rotX = -py * POINTER_PARALLAX_DEGREES * fx;
        const rotY = tilt + px * POINTER_PARALLAX_DEGREES * fx;
        const z = -dist * CARD_DEPTH_PX * fx;
        const scale =
          (isHero ? width / heroWidth : 1) *
          (1 - dist * 0.15) *
          (1 + (isHero ? speed * 0.02 * fx : 0)) *
          (1 - sweep * 0.08);

        const leave = position === 2 ? smooth(p, FILM_TRANSFER_START, FILM_TRANSFER_START + 0.006) : 0;
        el.style.opacity = String((isHero ? 1 : appearRaw) * (1 - dist * 0.14) * (1 - leave));
        el.style.zIndex = String(10 - Math.round(dist * 4));
        el.style.transform =
          `translate3d(${center - cardWidth / 2 + shiftX}px, ${y + entryY - (cardWidth * 8) / 9}px, ${z}px) ` +
          `rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${fan + entryZ}deg) scale(${scale})`;

        el.style.setProperty("--dim", (dist * 0.3).toFixed(3));
        el.style.setProperty("--focus", focus.toFixed(3));
        el.style.setProperty("--sheen", `${(lerp(-60, 160, clamp(center / stage.width, 0, 1)) + vel * 50).toFixed(1)}%`);
        if (!isHero) {
          el.style.setProperty("--film-parallax", `${parallaxY.toFixed(2)}%`);
          el.style.setProperty("--film-px", `${(-signed * 5 * fx).toFixed(2)}%`);
        }
      }

      root.style.setProperty("--film-assembly", assemble.toFixed(3));
      root.style.setProperty("--film-sweep", `${lerp(112, -12, sweep)}%`);
      root.style.setProperty("--rail-x", `${x}px`);
      root.style.setProperty("--rail-y", `${y}px`);
      root.style.setProperty("--rail-shift", `${-scrub * heroWidth * 0.5}px`);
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
        return;
      }
      render();

      const settled =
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
        if (sync()) render();
        return;
      }
      if (sync()) wake();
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
    };
  }, [row, videoRef]);

  return (
    <div ref={rootRef} className="rim-edit-handoff" aria-hidden="true">
      <div className="rim-film-glow" />
      <div className="rim-film-rail" />
      <div className="rim-film-cards" data-scroll-velocity>
        {STILLS.map(({ source }, index) => (
          <div
            key={source}
            ref={(element) => {
              stillRefs.current[index] = element;
              if (source === "lights") transferCard.current = element;
            }}
            className="rim-film-card rim-film-still"
          >
            <Image src={`/media/filmstrip/${source}.webp`} alt="" fill loading="eager" sizes="(max-width: 700px) 26vw, 270px" />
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