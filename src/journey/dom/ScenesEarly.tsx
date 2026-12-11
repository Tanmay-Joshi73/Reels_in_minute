"use client";

import { useEffect, useRef } from "react";
import { MapPin, Sparkles } from "lucide-react";
import { subscribe } from "../store";
import { clamp, easeInOutCubic, ramp, smooth, windowed } from "../math";

const KIT_ITEMS = [
  { name: "Cinema camera", spec: "4K · 60fps", tag: "A-CAM" },
  { name: "3-Axis gimbal", spec: "Stabilised run", tag: "MOVEMENT" },
  { name: "Phone rig", spec: "9:16 vertical", tag: "LIVE" },
  { name: "Drone", spec: "DGCA-safe", tag: "AERIAL" },
  { name: "Lavalier mics", spec: "Dual channel", tag: "AUDIO" },
  { name: "SD cards", spec: "UHS-II V90", tag: "FAST IO" },
  { name: "Edit laptop", spec: "On-site cut", tag: "BACKSTAGE" },
  { name: "Crew lanyards", spec: "RIM-red pass", tag: "CREW" },
] as const;

/**
 * Scroll-scrubbed Scenes 02–04 overlays:
 * - 02 The Arrival: Top-down flat-lay of RIM kit + shot-list + viewfinder push
 * - 03 The Moment: Camera viewfinder frame + "KEY MOMENT CAPTURED" flash + tags
 * - 04 The Handoff: SD card flight + backstage split-screen laptop import
 */
export function ScenesEarly() {
  const s2Ref = useRef<HTMLDivElement>(null);
  const kitRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shotListRef = useRef<HTMLDivElement>(null);

  const s3Ref = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const sdFlyRef = useRef<HTMLDivElement>(null);

  const s4Ref = useRef<HTMLDivElement>(null);
  const importBarRef = useRef<HTMLDivElement>(null);
  const importPctRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    return subscribe((p) => {
      // ── Scene 02: The Arrival (0.095 -> 0.185) ──
      if (s2Ref.current) {
        const vis = windowed(p, 0.095, 0.182, 0.012, 0.014);
        const push = smooth(p, 0.162, 0.185);
        s2Ref.current.style.opacity = String(vis);
        s2Ref.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
        s2Ref.current.style.transform = `scale(${(1 + push * 0.35).toFixed(3)})`;
      }
      kitRefs.current.forEach((el, i) => {
        if (!el) return;
        const t0 = 0.092 + i * 0.0065;
        const k = smooth(p, t0, t0 + 0.014);
        el.style.opacity = String(k);
        el.style.transform = `translateY(${(1 - k) * 20}px) scale(${0.94 + k * 0.06})`;
      });
      if (shotListRef.current) {
        const sl = smooth(p, 0.145, 0.16);
        shotListRef.current.style.opacity = String(sl);
        shotListRef.current.style.transform = `translateY(${(1 - sl) * 10}px)`;
      }

      // ── Scene 03: The Moment Viewfinder & Flash (0.18 -> 0.305) ──
      if (s3Ref.current) {
        const vis = windowed(p, 0.18, 0.3, 0.012, 0.012);
        s3Ref.current.style.opacity = String(vis);
        s3Ref.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
      }
      if (flashRef.current) {
        const f = windowed(p, 0.242, 0.278, 0.006, 0.012);
        flashRef.current.style.opacity = String(f);
        flashRef.current.style.transform = `scale(${0.92 + f * 0.08})`;
      }
      if (sdFlyRef.current) {
        const fly = easeInOutCubic(ramp(p, 0.28, 0.325));
        const vis = windowed(p, 0.278, 0.328, 0.005, 0.008);
        sdFlyRef.current.style.opacity = String(vis);
        sdFlyRef.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
        sdFlyRef.current.style.transform = `translate(${-10 + fly * 52}vw, ${Math.sin(fly * Math.PI) * -60}px) rotate(${fly * 18}deg) scale(${1 - fly * 0.2})`;
      }

      // ── Scene 04: The Handoff (0.298 -> 0.375) ──
      if (s4Ref.current) {
        const vis = windowed(p, 0.298, 0.372, 0.012, 0.014);
        const expand = smooth(p, 0.354, 0.374);
        s4Ref.current.style.opacity = String(vis);
        s4Ref.current.style.visibility = vis < 0.005 ? "hidden" : "visible";
        s4Ref.current.style.transform = `scale(${(1 + expand * 0.25).toFixed(3)})`;
      }
      const imp = clamp(ramp(p, 0.312, 0.354), 0, 1);
      if (importBarRef.current) importBarRef.current.style.transform = `scaleX(${imp})`;
      if (importPctRef.current) importPctRef.current.textContent = `${Math.round(imp * 42)} / 42 clips`;
    });
  }, []);

  return (
    <>
      {/* ─────────────────────── SCENE 02: THE ARRIVAL ─────────────────────── */}
      <div
        ref={s2Ref}
        style={{ opacity: 0, visibility: "hidden" }}
        className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-ink/85 px-5 pt-16 backdrop-blur-sm sm:px-10"
      >
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="eyebrow text-tally">02 · The arrival · Sat 7:40 PM</p>
            <h2 className="display mt-4 text-[clamp(2.2rem,4.5vw,4.1rem)] text-balance">
              A full crew. Not a guy with a phone.
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-bone/75">
              Shooters, an on-site editor and a drone operator, sized to your event. Backed by Reddy Arts Media, in
              production since 2003.
            </p>
            <div
              ref={shotListRef}
              style={{ opacity: 0 }}
              className="mt-6 rounded-xl border border-white/10 bg-ink-2 p-4"
            >
              <p className="font-mono text-[0.65rem] tracking-[0.14em] text-tally uppercase">Shot-list card</p>
              <p className="mt-1.5 font-mono text-xs text-bone/90 sm:text-sm">
                Opening · Ribbon · Crowd · Drone reveal · CEO line.
              </p>
            </div>
          </div>

          {/* Top-down flat lay of RIM kit */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-[#09090b] p-4 shadow-2xl sm:p-6">
              <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
                <span className="font-mono text-[0.65rem] tracking-[0.14em] text-mute uppercase">
                  RIM Flight Case · Top-Down Kit
                </span>
                <span className="font-mono text-[0.65rem] text-tally">8 UNITS READY</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {KIT_ITEMS.map((item, i) => (
                  <div
                    key={item.name}
                    ref={(el) => {
                      kitRefs.current[i] = el;
                    }}
                    style={{ opacity: 0 }}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-ink-2 p-3"
                  >
                    <span className="font-mono text-[0.58rem] tracking-widest text-tally uppercase">{item.tag}</span>
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-bone sm:text-sm">{item.name}</p>
                      <p className="mt-0.5 font-mono text-[0.65rem] text-mute">{item.spec}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────── SCENE 03: VIEWFINDER & FLASH ─────────────────────── */}
      <div
        ref={s3Ref}
        style={{ opacity: 0, visibility: "hidden" }}
        className="pointer-events-none fixed inset-0 z-20"
      >
        {/* Viewfinder corner brackets */}
        <div className="fixed inset-6 hidden sm:block">
          <div className="absolute top-12 left-0 size-8 border-t-2 border-l-2 border-white/30" />
          <div className="absolute top-12 right-0 size-8 border-t-2 border-r-2 border-white/30" />
          <div className="absolute bottom-6 left-0 size-8 border-b-2 border-l-2 border-white/30" />
          <div className="absolute right-0 bottom-6 size-8 border-r-2 border-b-2 border-white/30" />
        </div>

        {/* Floating spec tags */}
        <div className="fixed top-24 right-6 hidden flex-col items-end gap-2 sm:flex">
          <span className="rounded-full border border-white/15 bg-ink/80 px-3 py-1 font-mono text-[0.68rem] text-bone backdrop-blur">
            4K · 60fps
          </span>
          <span className="rounded-full border border-white/15 bg-ink/80 px-3 py-1 font-mono text-[0.68rem] text-bone backdrop-blur">
            Drone angle
          </span>
          <span className="rounded-full border border-white/15 bg-ink/80 px-3 py-1 font-mono text-[0.68rem] text-bone backdrop-blur">
            Audio clean
          </span>
        </div>

        {/* KEY MOMENT CAPTURED flash */}
        <div
          ref={flashRef}
          style={{ opacity: 0 }}
          className="fixed top-24 left-1/2 -translate-x-1/2 rounded-full border border-tally bg-rim/90 px-5 py-2 shadow-[0_0_30px_rgba(224,38,44,0.55)] backdrop-blur"
        >
          <span className="flex items-center gap-2 font-mono text-xs font-bold tracking-[0.16em] text-bone uppercase">
            <Sparkles className="size-3.5 text-bone" />
            KEY MOMENT CAPTURED · CLOCK STARTED
          </span>
        </div>
      </div>

      {/* Flying SD Card (03 -> 04) */}
      <div
        ref={sdFlyRef}
        style={{ opacity: 0, visibility: "hidden" }}
        className="pointer-events-none fixed top-1/2 left-1/2 z-30 -translate-x-1/2 -translate-y-1/2"
      >
        <div className="flex h-20 w-16 flex-col justify-between rounded-md border-2 border-tally bg-ink-2 p-2 shadow-[0_12px_40px_rgba(224,38,44,0.4)]">
          <span className="font-mono text-[0.55rem] font-bold text-tally">SDXC</span>
          <span className="font-mono text-[0.6rem] text-bone">128GB V90</span>
        </div>
      </div>

      {/* ─────────────────────── SCENE 04: THE HANDOFF ─────────────────────── */}
      <div
        ref={s4Ref}
        style={{ opacity: 0, visibility: "hidden" }}
        className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-ink/75 px-5 pt-16 backdrop-blur-[2px] sm:px-10"
      >
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-8 lg:grid-cols-12">
          {/* Left: Blurred stage + map pin + copy */}
          <div className="lg:col-span-6">
            <p className="eyebrow text-tally">04 · The handoff · 00:00 → 02:10</p>
            <h2 className="display mt-4 text-[clamp(2.2rem,4.4vw,4rem)] text-balance">
              No courier. No &ldquo;we&apos;ll send it next week.&rdquo;
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-bone/75">
              Our editor sits at your venue, so footage moves from camera to cut in seconds.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-tally/40 bg-rim/20 px-4 py-1.5 font-mono text-xs text-bone">
              <MapPin className="size-3.5 text-tally" />
              Editor on site · 20 m from stage
            </div>
          </div>

          {/* Right: Backstage Laptop Import */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl border border-white/15 bg-[#131318] p-6 shadow-[0_0_80px_rgba(224,38,44,0.18)]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs tracking-wider text-mute uppercase">Backstage Station</span>
                <span className="font-mono text-xs text-tally">SD CARD MOUNTED</span>
              </div>
              <p className="mt-4 text-lg font-semibold text-bone">Importing 42 clips…</p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  ref={importBarRef}
                  className="h-full w-full origin-left bg-tally"
                  style={{ transform: "scaleX(0)" }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between font-mono text-xs text-mute">
                <span>RAW_CAM_A + DRONE_01</span>
                <span ref={importPctRef} className="text-bone tabular-nums">
                  0 / 42 clips
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

