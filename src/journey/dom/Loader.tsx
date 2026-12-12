"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export type LoaderHandle = { set: (progress: number) => void; done: () => void };

/** Branded loader: ● REELS IN MINUTES with 0->100 counter, red stage sweep, skips on repeat visits. */
export const Loader = forwardRef<LoaderHandle>(function Loader(_, ref) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const sweep = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const finished = useRef(false);
  const inerted = useRef<Element[]>([]);
  const release = () => {
    for (const el of inerted.current) el.removeAttribute("inert");
    inerted.current = [];
  };

  useEffect(() => {
    try {
      if (sessionStorage.getItem("rim_visited") === "1" && root.current) {
        root.current.style.display = "none";
        finished.current = true;
      }
    } catch {
      // ignore storage errors
    }
    // While the loader covers the page, nothing behind it can take focus or be read out.
    if (!finished.current && root.current) {
      for (let node: Element = root.current; node.parentElement && node !== document.body; node = node.parentElement) {
        for (const sibling of node.parentElement.children) {
          if (sibling !== node && !sibling.hasAttribute("inert") && sibling.tagName !== "SCRIPT") {
            sibling.setAttribute("inert", "");
            inerted.current.push(sibling);
          }
        }
      }
    }
    return release;
  }, []);

  useImperativeHandle(ref, () => ({
    set(progress: number) {
      if (finished.current) return;
      shown.current = Math.max(shown.current, progress);
      if (bar.current) bar.current.style.transform = `scaleX(${shown.current})`;
      if (pct.current) pct.current.textContent = String(Math.round(shown.current * 100)).padStart(3, "0");
    },
    done() {
      if (finished.current) return;
      finished.current = true;
      release();
      this.set(1);
      try {
        sessionStorage.setItem("rim_visited", "1");
      } catch {
        // ignore
      }
      if (sweep.current) {
        sweep.current.style.transform = "translateX(120%)";
      }
      const el = root.current;
      if (!el) return;
      setTimeout(() => {
        el.style.opacity = "0";
        el.style.pointerEvents = "none";
        setTimeout(() => {
          el.style.display = "none";
        }, 650);
      }, 280);
    },
  }));

  return (
    <div
      ref={root}
      role="status"
      aria-label="Loading"
      data-rim-loader
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden bg-ink transition-opacity duration-600"
    >
      {/* Without JavaScript the loader would never finish: don't show it at all. */}
      <noscript>
        <style>{"[data-rim-loader]{display:none!important}"}</style>
      </noscript>
      {/* Stage light sweep across on 100% */}
      <div
        ref={sweep}
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -left-full w-full bg-gradient-to-r from-transparent via-tally/25 to-transparent transition-transform duration-700 ease-out"
      />
      <div className="relative w-[min(20rem,74vw)]">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow flex items-center gap-2 text-bone">
            <span aria-hidden className="rec-dot size-2 rounded-full bg-tally" />
            REELS IN MINUTES
          </span>
          <span ref={pct} aria-hidden className="font-mono text-sm font-bold text-bone tabular-nums">
            000
          </span>
        </div>
        <div aria-hidden className="mt-4 h-[2px] w-full bg-white/10">
          <div
            ref={bar}
            className="h-[2px] w-full origin-left bg-tally transition-transform duration-300"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </div>
    </div>
  );
});
