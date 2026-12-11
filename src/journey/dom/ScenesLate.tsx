"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, Share2 } from "lucide-react";
import { clients, numbers, rippleReels, stagePanels } from "@/src/content/siteContent";
import { subscribe } from "../store";
import { clamp, ramp, smooth, windowed } from "../math";

/**
 * Scroll-scrubbed Scenes 07–09 overlays:
 * - 07 The Drop Climax: "Your reel is ready" notification, post badge, "14 min 12 s" stamp, witness moment
 * - 08 The Ripple: Wall of phones playing real RIM reels, D Y Patil comment, 4 big stats, 12-logo marquee
 * - 09 Every Stage: 6-panel pinned horizontal scroll (swipe carousel on mobile)
 */
export function ScenesLate() {
  const dropToastRef = useRef<HTMLDivElement>(null);
  const dropStampRef = useRef<HTMLDivElement>(null);

  const s8Ref = useRef<HTMLDivElement>(null);
  const wallPhaseRef = useRef<HTMLDivElement>(null);
  const statsPhaseRef = useRef<HTMLDivElement>(null);
  const statRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const s9Ref = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const targets = [340, 19, 1, 6000];
    const suffixes = ["+", "M+", "M+", "+"];

    return subscribe((p) => {
      // ── Scene 07: Drop Climax Overlays (0.64 -> 0.76) ──
      if (dropToastRef.current) {
        const vis = windowed(p, 0.655, 0.75, 0.012, 0.015);
        dropToastRef.current.style.opacity = String(vis);
        dropToastRef.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
        dropToastRef.current.style.transform = `translateY(${(1 - vis) * 16}px)`;
      }
      if (dropStampRef.current) {
        const stamp = windowed(p, 0.692, 0.755, 0.008, 0.015);
        dropStampRef.current.style.opacity = String(stamp);
        dropStampRef.current.style.visibility = stamp < 0.005 ? "hidden" : "visible";
        dropStampRef.current.style.transform = `scale(${0.92 + stamp * 0.08})`;
      }

      // ── Scene 08: The Ripple (0.76 -> 0.87) ──
      if (s8Ref.current) {
        const vis = windowed(p, 0.755, 0.87, 0.014, 0.014);
        s8Ref.current.style.opacity = String(vis);
        s8Ref.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
      }
      if (wallPhaseRef.current) {
        const wall = 1 - smooth(p, 0.808, 0.824);
        wallPhaseRef.current.style.opacity = String(wall);
        wallPhaseRef.current.style.transform = `scale(${1 - (1 - wall) * 0.06})`;
        wallPhaseRef.current.style.pointerEvents = wall > 0.2 ? "auto" : "none";
      }
      if (statsPhaseRef.current) {
        const st = smooth(p, 0.812, 0.828);
        statsPhaseRef.current.style.opacity = String(st);
        statsPhaseRef.current.style.transform = `translateY(${(1 - st) * 28}px)`;
        statsPhaseRef.current.style.pointerEvents = st > 0.2 ? "auto" : "none";
      }
      const countT = clamp(ramp(p, 0.815, 0.848), 0, 1);
      statRefs.current.forEach((el, i) => {
        if (!el) return;
        const val = Math.round(targets[i] * countT);
        el.textContent = `${val.toLocaleString("en-IN")}${suffixes[i]}`;
      });

      // ── Scene 09: Every Stage Horizontal Scroll (0.87 -> 0.97) ──
      if (s9Ref.current) {
        const vis = windowed(p, 0.865, 0.975, 0.012, 0.012);
        s9Ref.current.style.opacity = String(vis);
        s9Ref.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
      }
      if (trackRef.current && window.innerWidth >= 768) {
        const hx = clamp(ramp(p, 0.875, 0.962), 0, 1);
        const maxShift = Math.max(0, trackRef.current.scrollWidth - window.innerWidth);
        trackRef.current.style.transform = `translate3d(${-hx * maxShift}px, 0, 0)`;
      }
    });
  }, []);

  // Duplicate 8 real reels into 15 tiles (5x3 desktop grid)
  const wallTiles = [...rippleReels, ...rippleReels.slice(0, 7)];

  return (
    <>
      {/* ─────────────────────── SCENE 07: DROP NOTIFICATION & CLIMAX STAMP ─────────────────────── */}
      <div
        ref={dropToastRef}
        style={{ opacity: 0, visibility: "hidden" }}
        className="pointer-events-none fixed top-22 right-4 z-30 max-w-xs sm:right-8"
      >
        <div className="rounded-2xl border border-white/15 bg-[#15151a]/95 p-3.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-rim font-mono text-[0.65rem] font-bold text-bone">
              RIM
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-bone">Reels In Minutes · Your reel is ready 🎬</p>
              <p className="truncate font-mono text-[0.65rem] text-mute">
                Posted to @client · Collab with @reels_in_minutes
              </p>
            </div>
          </div>
        </div>
      </div>

      <div
        ref={dropStampRef}
        style={{ opacity: 0, visibility: "hidden" }}
        className="pointer-events-none fixed right-4 bottom-24 z-30 sm:right-8 sm:bottom-10"
      >
        <div className="rounded-2xl border border-tally/60 bg-rim/90 px-5 py-3 shadow-[0_0_40px_rgba(224,38,44,0.45)] backdrop-blur-md">
          <p className="font-mono text-[0.65rem] tracking-[0.16em] text-bone/80 uppercase">Delivered on site</p>
          <p className="display mt-0.5 text-2xl text-bone sm:text-3xl">14 min 12 s</p>
          <p className="mt-1 text-[0.7rem] text-bone/85">Guests gathered around the phone, still at the venue.</p>
        </div>
      </div>

      {/* ─────────────────────── SCENE 08: THE RIPPLE ─────────────────────── */}
      <div
        ref={s8Ref}
        style={{ opacity: 0, visibility: "hidden" }}
        className="fixed inset-0 z-25 flex items-center justify-center bg-ink/95 px-4 pt-16 backdrop-blur-md sm:px-8"
      >
        {/* Phase A: 5x3 Wall of Phones + D Y Patil Comment */}
        <div ref={wallPhaseRef} className="relative mx-auto w-full max-w-[1320px]">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-tally">08 · The ripple · +1 hr</p>
              <h2 className="display mt-2 text-[clamp(1.8rem,3.6vw,3.2rem)]">Then it spreads across the room.</h2>
            </div>
            <div className="max-w-md rounded-xl border border-white/15 bg-ink-2 px-4 py-2.5">
              <p className="text-xs font-medium text-bone sm:text-sm">
                &ldquo;yaar ghar toh jaane do, itne mein hi reel gir bhi ja rahi hai&rdquo;
              </p>
              <p className="mt-0.5 font-mono text-[0.64rem] text-mute">
                Real comment · D Y Patil fest (&ldquo;Let us get home first — the reel&apos;s already dropping!&rdquo;)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3">
            {wallTiles.map((reel, idx) => (
              <div
                key={`${reel.title}-${idx}`}
                className={`relative aspect-[9/14] overflow-hidden rounded-xl border border-white/10 bg-ink-2 ${
                  idx >= 6 ? "hidden sm:block" : ""
                }`}
              >
                <Image
                  src={reel.poster}
                  alt={reel.title}
                  fill
                  sizes="(max-width: 640px) 30vw, 18vw"
                  className="object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />
                <div className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 font-mono text-[0.58rem] text-bone">
                  <Heart className="size-2.5 fill-tally text-tally" />
                  {reel.views}
                </div>
                <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
                  <span className="truncate font-mono text-[0.6rem] text-bone/90">{reel.title}</span>
                  <span className="flex items-center gap-1 text-bone/70">
                    <MessageCircle className="size-2.5" />
                    <Share2 className="size-2.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Phase B: 4 Big Stats + 12-Logo Marquee */}
        <div
          ref={statsPhaseRef}
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-x-0 mx-auto w-full max-w-[1320px] px-4 sm:px-8"
        >
          <p className="eyebrow text-tally">08 · The ripple · {numbers.heading}</p>
          <h2 className="display mt-3 max-w-3xl text-[clamp(2.1rem,4.5vw,4.2rem)]">Shared while it still matters.</h2>
          <p className="mt-3 max-w-xl text-sm text-bone/70 sm:text-base">
            Content posted during the event gets shared by everyone in the room. {numbers.note}
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {numbers.items.map((item, i) => (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-ink-2 p-5 sm:p-6">
                <span
                  ref={(el) => {
                    statRefs.current[i] = el;
                  }}
                  className="display block text-[clamp(2rem,4vw,3.5rem)] text-tally tabular-nums"
                >
                  {item.value}
                </span>
                <span className="mt-2 block text-xs text-mute sm:text-sm">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="mt-10 border-t border-white/10 pt-6">
            <p className="font-mono text-[0.66rem] tracking-[0.15em] text-mute uppercase">
              Trusted by manufacturers, institutions, public bodies, expos and event houses across Pune.
            </p>
            <div className="mt-5 overflow-hidden">
              <div className="animate-marquee flex w-max items-center gap-10">
                {[...clients, ...clients].map((c, i) => (
                  <div
                    key={`${c.name}-${i}`}
                    className="flex h-12 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] px-4 py-2"
                  >
                    <Image
                      src={c.logo}
                      alt={c.name}
                      width={c.w}
                      height={c.h}
                      className="h-7 w-auto object-contain opacity-85 brightness-0 invert"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────── SCENE 09: EVERY STAGE (HORIZONTAL SCROLL) ─────────────────────── */}
      <div
        ref={s9Ref}
        style={{ opacity: 0, visibility: "hidden" }}
        className="fixed inset-0 z-25 flex flex-col justify-center overflow-hidden bg-ink pt-16"
      >
        <div className="mx-auto mb-4 w-full max-w-[1440px] px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow text-tally">09 · Every stage · ∞ Repeat</p>
              <h2 className="display mt-1.5 text-[clamp(1.8rem,3.4vw,3rem)]">One crew. Every kind of moment.</h2>
            </div>
            <p className="max-w-sm text-xs text-mute sm:text-sm">
              Up to five events covered at the same time, across Pune, PCMC and beyond.
            </p>
          </div>
        </div>

        <div className="w-full overflow-x-auto md:overflow-hidden">
          <div
            ref={trackRef}
            className="flex snap-x snap-mandatory gap-5 px-5 pb-4 will-change-transform md:w-max md:snap-none md:px-10"
          >
            {stagePanels.map((panel) => (
              <article
                key={panel.id}
                className="relative flex h-[60vh] w-[84vw] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-ink-2 p-6 sm:w-[62vw] md:h-[64vh] md:w-[44vw] lg:w-[34vw]"
              >
                <video
                  className="absolute inset-0 h-full w-full object-cover opacity-55"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="none"
                  poster={panel.poster}
                >
                  <source src={panel.video} type="video/mp4" />
                </video>
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/30" />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="font-mono text-xs tracking-wider text-bone/90 uppercase">{panel.sector}</span>
                  <span className="rounded-full border border-tally/60 bg-rim/85 px-3 py-1 font-mono text-[0.66rem] font-semibold text-bone">
                    Delivered in {panel.deliveredIn}
                  </span>
                </div>

                <div className="relative z-10">
                  <p className="font-mono text-xs text-tally">{panel.clients}</p>
                  <h3 className="display mt-2 text-2xl text-balance text-bone sm:text-3xl">{panel.headline}</h3>
                  <Link
                    href={panel.href}
                    className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium tracking-wider text-bone uppercase transition-colors hover:text-tally"
                  >
                    See this work <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

