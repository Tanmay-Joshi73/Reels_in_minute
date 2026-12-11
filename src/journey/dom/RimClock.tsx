"use client";

import { useEffect, useRef } from "react";
import { subscribe } from "../store";
import { rimClockAt } from "../timeline";

/**
 * Persistent RIM Clock HUD.
 * - Bottom-left on desktop, compact top pill on mobile.
 * - Shows time of day in Scenes 01–02, switches to a live RIM-red timer at
 *   00:00 when the key moment is captured, stops at 14:12 Delivered, then
 *   tracks +1:00 -> ∞ -> 00:00 waiting.
 * - Scales up 1.5x on desktop during the Call scene (p < 0.09) so the brand
 *   signature has presence in the first frame, then settles back.
 */
export function RimClock() {
  const wrap = useRef<HTMLDivElement>(null);
  const timeEl = useRef<HTMLSpanElement>(null);
  const subEl = useRef<HTMLSpanElement>(null);
  const dotEl = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const scanRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapEl = wrap.current;
    if (wrapEl) {
      wrapEl.style.opacity = "0";
      wrapEl.style.transform = "translate3d(0, 12px, 0) scale(0.96)";
      const raf = requestAnimationFrame(() => {
        wrapEl.style.transition =
          "opacity 700ms cubic-bezier(0.22,1,0.36,1), transform 900ms cubic-bezier(0.22,1,0.36,1)";
        wrapEl.style.opacity = "1";
        wrapEl.style.transform = "translate3d(0,0,0) scale(1)";
      });
      return () => cancelAnimationFrame(raf);
    }
  }, []);

  useEffect(() => {
    let lastKey = "";
    return subscribe((p) => {
      const state = rimClockAt(p);
      const hero = p < 0.09;
      const key = `${state.mode}|${state.time}|${state.sub}|${state.live}|${hero}`;
      if (key === lastKey) return;
      lastKey = key;

      if (wrap.current) {
        const firstDelivery = state.mode === "delivered" && wrap.current.dataset.mode !== "delivered";
        if (firstDelivery) {
          wrap.current.animate(
            [{ scale: "1" }, { scale: "1.15", offset: 0.35 }, { scale: "1" }],
            { duration: 360, easing: "ease-out" },
          );
        }
        wrap.current.dataset.mode = state.mode;
        wrap.current.dataset.hero = hero ? "1" : "0";
      }
      if (timeEl.current) timeEl.current.textContent = state.time;
      if (subEl.current) subEl.current.textContent = state.sub;
      if (dotEl.current) dotEl.current.dataset.live = state.live ? "1" : "0";
      if (ringRef.current) ringRef.current.dataset.live = state.live ? "1" : "0";
      if (scanRef.current) scanRef.current.dataset.active = state.live ? "1" : "0";
    });
  }, []);

  return (
    <div
      ref={wrap}
      data-mode="tod"
      data-hero="1"
      aria-live="off"
      className="group pointer-events-none fixed top-[4.4rem] left-3 z-40 flex origin-bottom-left items-center gap-3 rounded-xl border border-white/10 bg-[#121216]/85 px-3 py-1.5 backdrop-blur-md transition-[color,background-color,border-color,box-shadow,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] data-[mode=delivered]:border-tally/60 data-[mode=delivered]:bg-rim/90 data-[mode=running]:border-tally/70 data-[mode=running]:bg-rim/90 data-[mode=running]:shadow-[0_0_24px_rgba(224,38,44,0.35)] sm:top-auto sm:bottom-6 sm:left-6 sm:px-4 sm:py-2.5 sm:data-[hero=1]:scale-[1.5]"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-px -left-px size-2 border-t border-l border-bone/30 transition-colors duration-500 group-data-[mode=running]:border-tally/70 group-data-[mode=delivered]:border-tally/70"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -top-px -right-px size-2 border-t border-r border-bone/30 transition-colors duration-500 group-data-[mode=running]:border-tally/70 group-data-[mode=delivered]:border-tally/70"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-px -left-px size-2 border-b border-l border-bone/30 transition-colors duration-500 group-data-[mode=running]:border-tally/70 group-data-[mode=delivered]:border-tally/70"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-px -right-px size-2 border-b border-r border-bone/30 transition-colors duration-500 group-data-[mode=running]:border-tally/70 group-data-[mode=delivered]:border-tally/70"
      />

      <div
        ref={ringRef}
        data-live="0"
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-500 data-[live=1]:opacity-100"
      >
        <div className="absolute inset-0 animate-[rimPulse_2.4s_ease-in-out_infinite] rounded-xl ring-1 ring-tally/40" />
        <div className="absolute inset-0 animate-[rimPulse_2.4s_ease-in-out_infinite_0.6s] rounded-xl ring-1 ring-tally/20" />
      </div>

      <div
        ref={scanRef}
        data-active="0"
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl opacity-0 transition-opacity duration-500 data-[active=1]:opacity-100"
      >
        <div className="absolute inset-y-0 -left-full w-1/2 animate-[rimScan_3.6s_linear_infinite] bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
      </div>

      <span
        ref={dotEl}
        data-live="0"
        className="relative size-2 shrink-0 rounded-full bg-white/30 transition-colors duration-500 data-[live=1]:animate-pulse data-[live=1]:bg-white data-[live=1]:shadow-[0_0_10px_rgba(255,255,255,0.9)]"
      />
      <div className="relative flex items-baseline gap-2.5 sm:flex-col sm:gap-0.5">
        <span
          ref={timeEl}
          className="font-mono text-base font-bold tracking-tight text-bone tabular-nums transition-[text-shadow,color] duration-500 data-[live=1]:text-white sm:text-xl [.group[data-mode=running]_&]:[text-shadow:0_0_12px_rgba(224,38,44,0.55)] [.group[data-mode=delivered]_&]:[text-shadow:0_0_12px_rgba(224,38,44,0.35)]"
        >
          4:12
        </span>
        <span
          ref={subEl}
          className="font-mono text-[0.62rem] tracking-[0.14em] text-bone/75 uppercase transition-colors duration-500 sm:text-[0.66rem]"
        >
          TUE · PM
        </span>
      </div>

      <style jsx>{`
        @keyframes rimPulse {
          0%, 100% { opacity: 0.15; transform: scale(1); }
          50% { opacity: 0.55; transform: scale(1.015); }
        }
        @keyframes rimScan {
          0% { transform: translateX(0); }
          100% { transform: translateX(400%); }
        }
      `}</style>
    </div>
  );
}