"use client";

import { useEffect, useRef } from "react";
import { ramp, windowed } from "../math";
import { journey, subscribe } from "../store";
import { CHIP_AT, COPY_VIS, SPLIT, splitAt, stageP } from "../timeline";
import { SceneCaption } from "./SceneCaption";

const EFFECT_LABELS = ["Cuts on the beat", "Punch-in 122%", "Hinglish captions", "Colour grade"];
// Phones show the chips in one short row between the phone and the copy.
const EFFECT_SHORT = ["Beat cuts", "Punch-in", "Captions", "Colour"];

export function Scene06Transform() {
  const chips = useRef<HTMLUListElement>(null);
  const splitLabels = useRef<HTMLDivElement>(null);
  const exportBar = useRef<HTMLDivElement>(null);
  const exportFill = useRef<HTMLDivElement>(null);
  const exportText = useRef<HTMLSpanElement>(null);

  // Phones: keep the chip row sitting just above the copy, whatever height the copy wraps to.
  useEffect(() => {
    const copy = document.getElementById("copy-transform");
    const list = chips.current;
    if (!copy || !list) return;
    const place = () => list.style.setProperty("--copy-height", `${copy.offsetHeight}px`);
    place();
    const observer = new ResizeObserver(place);
    observer.observe(copy);
    return () => observer.disconnect();
  }, []);

  useEffect(() => subscribe((p) => {
    const sp = stageP(p);

    if (chips.current) {
      const o = windowed(sp, SPLIT.appear[0], 0.645, 0.016, 0.02);
      chips.current.style.opacity = String(o);
      chips.current.style.visibility = o < 0.002 ? "hidden" : "visible";
      const scrollSplit = splitAt(sp);
      const manual = journey.splitWeight > 0 && journey.splitOverride !== null;
      const split = manual
        ? scrollSplit + (journey.splitOverride! - scrollSplit) * journey.splitWeight
        : scrollSplit;
      const sweeping = manual || sp >= SPLIT.sweep[0];
      // One trigger: all four chips light together as the divider passes the first one.
      const on = sp >= SPLIT.sweep[1] || (sweeping && split <= CHIP_AT[0]);
      Array.from(chips.current.children).forEach((li) => {
        (li as HTMLElement).dataset.on = on ? "1" : "0";
      });
    }

    if (splitLabels.current) {
      const o = windowed(sp, SPLIT.appear[0], 0.61, 0.016, 0.015);
      splitLabels.current.style.opacity = String(o);
      splitLabels.current.style.visibility = o < 0.002 ? "hidden" : "visible";
    }

    // Exporting 1080x1920 bar (scene 06)
    if (exportBar.current && exportFill.current && exportText.current) {
      const o = windowed(p, 0.585, 0.642, 0.01, 0.01);
      exportBar.current.style.opacity = String(o);
      exportBar.current.style.visibility = o < 0.002 ? "hidden" : "visible";
      const prog = ramp(p, 0.59, 0.632);
      exportFill.current.style.transform = `scaleX(${prog})`;
      exportText.current.textContent =
        prog >= 0.99 ? "Exporting 1080×1920 · 100% ✓ Ready" : `Exporting 1080×1920 · ${Math.round(prog * 100)}%`;
    }
  }), []);

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      <SceneCaption id="copy-transform" className="transform-copy top-[30vh]" visibility={COPY_VIS.transform}>
        <p className="eyebrow text-tally-text">06 · The transform</p>
        <h2 data-scroll-velocity data-scroll-reveal="0.552" className="display mt-4 text-[clamp(2.1rem,min(4.4vw,7vh),4.1rem)] text-balance">
          Same moment. Completely different story.
        </h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70">
          From raw footage to a finished, branded reel, while the people in it are still in the room.
        </p>
      </SceneCaption>

      {/* Split labels */}
      <div ref={splitLabels} aria-hidden style={{ opacity: 0, visibility: "hidden" }}>
        <span className="split-label split-label-raw eyebrow absolute top-[11vh] right-[calc(50%+min(28vh,26vw))] text-right whitespace-nowrap text-mute">
          Raw clip
        </span>
        <span className="split-label split-label-done eyebrow absolute top-[11vh] left-[calc(50%+min(28vh,26vw))] whitespace-nowrap text-tally-text">
          Finished reel
        </span>
      </div>

      {/* Scene 06: Effect chips */}
      <ul
        ref={chips}
        aria-hidden
        className="effect-chips absolute top-[34vh] left-[calc(50%+min(27vh,30vw))] flex flex-col gap-2.5"
        style={{ opacity: 0, visibility: "hidden" }}
      >
        {EFFECT_LABELS.map((c, i) => (
          <li
            key={c}
            data-on="0"
            className="flex w-max items-center gap-2.5 rounded-full border border-white/10 bg-ink/70 px-4 py-2 text-sm font-medium text-bone/40 transition-[color,border-color,transform,opacity] duration-300 data-[on=1]:translate-x-0 data-[on=1]:border-tally/70 data-[on=1]:bg-tally/15 data-[on=1]:text-bone data-[on=1]:animate-[chip-pop_700ms_var(--ease-out-quart)] data-[on=0]:-translate-x-2 data-[on=0]:opacity-45"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-tally" />
            <span className="chip-long">{c}</span>
            <span className="chip-short">{EFFECT_SHORT[i]}</span>
          </li>
        ))}
      </ul>

      {/* Scene 06: Export 1080x1920 render bar */}
      <div
        ref={exportBar}
        aria-hidden
        style={{ opacity: 0, visibility: "hidden" }}
        className="export-bar fixed bottom-10 left-1/2 w-[min(22rem,82vw)] -translate-x-1/2 rounded-xl border border-white/15 bg-ink/85 px-4 py-3 backdrop-blur-md"
      >
        <span ref={exportText} className="block font-mono text-[0.68rem] tracking-wider text-bone uppercase">
          Exporting 1080×1920 · 0%
        </span>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div ref={exportFill} className="h-full w-full origin-left bg-tally" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>
    </div>
  );
}
