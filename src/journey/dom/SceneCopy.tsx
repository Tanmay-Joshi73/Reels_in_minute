"use client";

import { useEffect, useRef } from "react";
import { journey, subscribe } from "../store";
import { BEAT_LABELS, CHIP_AT, COPY_VIS, SPLIT, splitAt, stageP } from "../timeline";
import { clamp, ramp, windowed } from "../math";

type Block = {
  id: string;
  vis: (p: number) => number;
  className: string;
  children: React.ReactNode;
};

const blocks: Block[] = [
  {
    id: "copy-moment",
    vis: COPY_VIS.moment,
    className: "copy-side top-[28vh]",
    children: (
      <>
        <p className="eyebrow flex items-center gap-3 text-tally">
          <span aria-hidden className="rec-dot size-2 rounded-full bg-tally" />
          03 · The moment
        </p>
        <h2 className="display mt-5 text-[clamp(2.2rem,4.8vw,4.5rem)] text-balance">
          The moment happens once. We&apos;re already rolling.
        </h2>
        <p className="mt-5 max-w-md text-base leading-relaxed text-bone/75 sm:text-lg">
          The second it happens, the 15-minute clock starts.
        </p>
      </>
    ),
  },
  {
    id: "copy-craft",
    vis: COPY_VIS.craft,
    className: "copy-side top-[26vh]",
    children: (
      <>
        <p className="eyebrow text-tally">05 · The craft</p>
        <h2 className="display mt-4 text-[clamp(2.1rem,4.4vw,4.1rem)] text-balance">Cinema quality, cut in minutes.</h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70 sm:text-lg">
          Cuts on the beat, captions people actually read, colour that makes your event look like a film, and your
          branding, all made for vertical screens.
        </p>
      </>
    ),
  },
  {
    id: "copy-transform",
    vis: COPY_VIS.transform,
    className: "copy-side top-[30vh]",
    children: (
      <>
        <p className="eyebrow text-tally">06 · The transform</p>
        <h2 className="display mt-4 text-[clamp(2.1rem,4.4vw,4.1rem)] text-balance">
          Same moment. Completely different story.
        </h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70">
          From raw footage to a finished, branded reel, while the people in it are still in the room.
        </p>
      </>
    ),
  },
  {
    id: "copy-live",
    vis: COPY_VIS.live,
    className: "copy-side top-[30vh]",
    children: (
      <>
        <p className="eyebrow text-tally">07 · The drop</p>
        <h2 className="display mt-4 text-[clamp(2.1rem,4.4vw,4.1rem)] text-balance">
          Your reel is live before you leave.
        </h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70">
          14 minutes after the moment, it&apos;s on your phone and on your feed, while your guests are still here to
          share it.
        </p>
      </>
    ),
  },
];

/**
 * Fixed DOM copy for 3D scenes 03, 05, 06, 07.
 * Opacity and offset are written directly from the journey store; React never re-renders while scrolling.
 */
export function SceneCopy() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const labels = useRef<HTMLDivElement>(null);
  const splitLabels = useRef<HTMLDivElement>(null);
  const exportBar = useRef<HTMLDivElement>(null);
  const exportFill = useRef<HTMLDivElement>(null);
  const exportText = useRef<HTMLSpanElement>(null);
  const ready = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const tick = useRef<SVGPathElement>(null);
  const pulsed = useRef(false);
  const chips = useRef<HTMLUListElement>(null);

  useEffect(
    () =>
      subscribe((p) => {
        const sp = stageP(p);

        blocks.forEach((b, i) => {
          const el = refs.current[i];
          if (!el) return;
          const o = b.vis(p);
          el.style.opacity = String(o);
          el.style.visibility = o < 0.002 ? "hidden" : "visible";
          el.style.setProperty("--shift", `${(1 - o) * 18}px`);
        });

        // Effect chips (scene 06 / internal S3)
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
          Array.from(chips.current.children).forEach((li, i) => {
            const on = sp >= SPLIT.sweep[1] || (sweeping && split <= CHIP_AT[i]);
            (li as HTMLElement).dataset.on = on ? "1" : "0";
          });
        }

        // Beat ticker (scene 05: evaluated in master p space)
        if (labels.current) {
          const o = windowed(p, 0.385, 0.54, 0.01, 0.015);
          labels.current.style.opacity = String(o);
          labels.current.style.visibility = o < 0.002 ? "hidden" : "visible";
          Array.from(labels.current.children).forEach((li, i) => {
            const [a, b] = BEAT_LABELS[i].range;
            const active = p >= a && p < b;
            (li as HTMLElement).dataset.active = active ? "1" : p >= b ? "done" : "0";
          });
        }

        // Raw / Sample edit labels (scene 06)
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
          const prog = clamp(ramp(p, 0.59, 0.632), 0, 1);
          exportFill.current.style.transform = `scaleX(${prog})`;
          exportText.current.textContent =
            prog >= 0.99 ? "Exporting 1080×1920 · 100% ✓ Ready" : `Exporting 1080×1920 · ${Math.round(prog * 100)}%`;
        }

        // Ready to publish (scene 07 / internal S4)
        if (ready.current && ring.current && tick.current) {
          const o = windowed(sp, 0.795, 0.88, 0.012, 0.02);
          ready.current.style.opacity = String(o);
          ready.current.style.visibility = o < 0.002 ? "hidden" : "visible";
          const r = ramp(sp, 0.8, 0.835);
          const t = ramp(sp, 0.83, 0.855);
          ring.current.style.strokeDashoffset = String(126 * (1 - r));
          tick.current.style.strokeDashoffset = String(30 * (1 - t));
          const done = t >= 1;
          if (done && !pulsed.current) {
            pulsed.current = true;
            ready.current.querySelector(".ready-dot")?.classList.add("ready-pulse");
          } else if (!done && pulsed.current) {
            pulsed.current = false;
            ready.current.querySelector(".ready-dot")?.classList.remove("ready-pulse");
          }
        }
      }),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {blocks.map((b, i) => (
        <div
          key={b.id}
          id={b.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={`absolute ${b.className}`}
          style={{
            opacity: 0,
            transform: "translateY(var(--shift, 0px))",
            visibility: "hidden",
          }}
        >
          {b.children}
        </div>
      ))}

      {/* Beat ticker (placed above bottom-left RIM clock) */}
      <div
        ref={labels}
        aria-hidden
        className="absolute bottom-24 left-5 hidden flex-col gap-1.5 font-mono text-[0.68rem] tracking-[0.12em] uppercase sm:left-6 md:flex"
        style={{ opacity: 0, visibility: "hidden" }}
      >
        {BEAT_LABELS.map((b) => (
          <span
            key={b.label}
            className="text-mute/50 transition-colors duration-300 data-[active=1]:text-tally data-[active=done]:text-mute"
          >
            {b.label}
          </span>
        ))}
      </div>

      {/* Split labels */}
      <div ref={splitLabels} aria-hidden style={{ opacity: 0, visibility: "hidden" }}>
        <span className="eyebrow absolute top-[11vh] right-[calc(50%+min(28vh,26vw))] text-right text-mute">
          Raw clip
        </span>
        <span className="eyebrow absolute top-[11vh] left-[calc(50%+min(28vh,26vw))] text-tally">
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
        {["Cuts on the beat", "Punch-in 122%", "Hinglish captions", "Colour grade"].map((c) => (
          <li
            key={c}
            data-on="0"
            className="flex w-max items-center gap-2.5 rounded-full border border-white/10 bg-ink/70 px-4 py-2 text-sm font-medium text-bone/40 transition-[color,border-color,transform,opacity] duration-300 data-[on=1]:translate-x-0 data-[on=1]:border-tally/70 data-[on=1]:bg-tally/15 data-[on=1]:text-bone data-[on=1]:animate-[chip-pop_700ms_var(--ease-out-quart)] data-[on=0]:-translate-x-2 data-[on=0]:opacity-45"
          >
            <span className="size-1.5 rounded-full bg-tally" />
            {c}
          </li>
        ))}
      </ul>

      {/* Scene 06: Export 1080x1920 render bar */}
      <div
        ref={exportBar}
        aria-hidden
        style={{ opacity: 0, visibility: "hidden" }}
        className="fixed bottom-10 left-1/2 w-[min(22rem,82vw)] -translate-x-1/2 rounded-xl border border-white/15 bg-ink/85 px-4 py-3 backdrop-blur-md"
      >
        <span ref={exportText} className="block font-mono text-[0.68rem] tracking-wider text-bone uppercase">
          Exporting 1080×1920 · 0%
        </span>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div ref={exportFill} className="h-full w-full origin-left bg-tally" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>

      {/* Ready to publish */}
      <div
        ref={ready}
        className="ready-pos absolute top-[40vh] left-[calc(50%+min(25vh,30vw))] flex items-center gap-5"
        style={{ opacity: 0, visibility: "hidden" }}
      >
        <span className="ready-dot relative grid size-28 place-items-center rounded-full">
          <svg viewBox="0 0 48 48" className="size-28 drop-shadow-[0_0_18px_rgba(224,38,44,0.45)]" aria-hidden>
            <circle cx="24" cy="24" r="20" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="2" />
            <circle
              ref={ring}
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#e0262c"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="126"
              strokeDashoffset="126"
              transform="rotate(-90 24 24)"
            />
            <path
              ref={tick}
              d="M16 24.5l5.5 5.5L33 18.5"
              fill="none"
              stroke="#e0262c"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="30"
              strokeDashoffset="30"
            />
          </svg>
        </span>
        <span className="ready-label hidden sm:block">
          <span className="block text-2xl font-semibold">Ready to publish</span>
          <span className="eyebrow mt-2 block text-mute">1080 × 1920 · 14:12 · live drop</span>
        </span>
      </div>
    </div>
  );
}
