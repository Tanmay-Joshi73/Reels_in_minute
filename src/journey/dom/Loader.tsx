"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";

export type LoaderHandle = { set: (progress: number) => void; done: () => void };

/** Branded loader. Progress is written imperatively from real load events. */
export const Loader = forwardRef<LoaderHandle>(function Loader(_, ref) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);

  useImperativeHandle(ref, () => ({
    set(progress: number) {
      shown.current = Math.max(shown.current, progress);
      if (bar.current) bar.current.style.transform = `scaleX(${shown.current})`;
      if (pct.current) pct.current.textContent = String(Math.round(shown.current * 100)).padStart(3, "0");
    },
    done() {
      this.set(1);
      const el = root.current;
      if (!el) return;
      el.style.opacity = "0";
      el.style.pointerEvents = "none";
      setTimeout(() => (el.style.display = "none"), 700);
    },
  }));

  return (
    <div
      ref={root}
      role="status"
      aria-label="Loading"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-ink transition-opacity duration-700"
    >
      <div className="w-[min(18rem,70vw)]">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow flex items-center gap-2 text-mute">
            <span aria-hidden className="rec-dot size-1.5 rounded-full bg-tally" />
            Reels in Minutes
          </span>
          <span ref={pct} className="font-mono text-xs text-bone tabular-nums">
            000
          </span>
        </div>
        <div className="mt-4 h-px w-full bg-white/10">
          <div ref={bar} className="h-px w-full origin-left bg-tally transition-transform duration-300" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>
    </div>
  );
});
