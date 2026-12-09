"use client";

import { useEffect, useRef } from "react";
import { journey, subscribe } from "../store";
import { BEAT_LABELS, CHIP_AT, COPY_VIS, SPLIT, splitAt } from "../timeline";
import { ramp, smooth, windowed } from "../math";

type Block = {
  id: string;
  /** opacity as a function of p */
  vis: (p: number) => number;
  className: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
};

const blocks: Block[] = [
  {
    id: "copy-moment",
    vis: COPY_VIS.moment,
    className: "copy-side top-[30vh]",
    children: (
      <>
        <p className="intro-eyebrow eyebrow flex items-center gap-3 text-mute">
          <span aria-hidden className="rec-dot size-2 rounded-full bg-tally" />
          01 · The raw moment
        </p>
        <h1 className="intro-lines display mt-6 text-[clamp(2.6rem,6vw,5.9rem)] text-balance">
          {"Every great reel starts with a moment.".split(" ").map((w, i, all) => (
            <span key={i}>
              <span className="intro-word">
                <span className="intro-line">{w}</span>
              </span>
              {i < all.length - 1 ? " " : null}
            </span>
          ))}
        </h1>
        <p className="intro-late mt-6 max-w-md text-lg leading-relaxed text-bone/75">
          We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes, while your event is
          still running.
        </p>
      </>
    ),
  },
  {
    id: "copy-craft",
    vis: COPY_VIS.craft,
    className: "copy-side top-[28vh]",
    children: (
      <>
        <p className="eyebrow text-mute">02 · The creative process</p>
        <h2 className="display mt-4 text-[clamp(2.1rem,4.4vw,4.2rem)] text-balance">Not just edited. Carefully crafted.</h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70 sm:text-lg">
          Editors sit at the venue and cut while the event runs: colour, sound, captions and branding, finished for
          vertical screens.
        </p>
      </>
    ),
  },
  {
    id: "copy-transform",
    vis: COPY_VIS.transform,
    className: "copy-side top-[34vh]",
    children: (
      <>
        <p className="eyebrow text-mute">03 · The transformation</p>
        <h2 className="display mt-4 text-[clamp(2.1rem,4.4vw,4.2rem)] text-balance">One video. A whole new experience.</h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70">
          Same clip, same frames. Drag across the screen to compare.
        </p>
      </>
    ),
  },
  {
    id: "copy-live",
    vis: COPY_VIS.live,
    className: "copy-side top-[34vh]",
    children: (
      <>
        <p className="eyebrow text-mute">04 · Ready to go live</p>
        <h2 className="display mt-4 text-[clamp(2.1rem,4.4vw,4.2rem)] text-balance">Your story. Ready for the spotlight.</h2>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-bone/70">
          Delivered to your team or posted straight to your handles, while people are still in the room.
        </p>
      </>
    ),
  },
];

/**
 * Fixed DOM copy for each scene. Opacity and offset are written directly from
 * the journey store; React never re-renders while scrolling.
 */
export function SceneCopy() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const cue = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const splitLabels = useRef<HTMLDivElement>(null);
  const ready = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const tick = useRef<SVGPathElement>(null);
  const pulsed = useRef(false);
  const chips = useRef<HTMLUListElement>(null);

  // Headline mask reveal, line by line: group the words by their rendered line
  // (wrapping depends on the viewport) and stagger each line.
  useEffect(() => {
    const words = Array.from(document.querySelectorAll<HTMLElement>("#copy-moment .intro-word"));
    const tops: number[] = [];
    words.forEach((w) => {
      const top = Math.round(w.offsetTop);
      let line = tops.findIndex((t) => Math.abs(t - top) < 8);
      if (line < 0) line = tops.push(top) - 1;
      (w.firstElementChild as HTMLElement).style.animationDelay = `${1150 + line * 170}ms`;
    });
  }, []);

  useEffect(
    () =>
      subscribe((p) => {
        blocks.forEach((b, i) => {
          const el = refs.current[i];
          if (!el) return;
          const o = b.vis(p);
          el.style.opacity = String(o);
          el.style.visibility = o < 0.002 ? "hidden" : "visible";
          // The hero line leaves upwards with a soft blur; others settle up from below.
          const leaving = i === 0;
          el.style.setProperty("--shift", `${(1 - o) * (leaving ? -36 : 18)}px`);
          el.style.filter = leaving && o < 0.999 ? `blur(${((1 - o) * 8).toFixed(2)}px)` : "";
        });


        // Effects light up one at a time as the divider passes the matching change (scene 03).
        if (chips.current) {
          const o = windowed(p, SPLIT.appear[0], 0.655, 0.016, 0.02);
          chips.current.style.opacity = String(o);
          chips.current.style.visibility = o < 0.002 ? "hidden" : "visible";
          const scrollSplit = splitAt(p);
          const manual = journey.splitWeight > 0 && journey.splitOverride !== null;
          const split = manual ? scrollSplit + (journey.splitOverride! - scrollSplit) * journey.splitWeight : scrollSplit;
          const sweeping = manual || p >= SPLIT.sweep[0];
          Array.from(chips.current.children).forEach((li, i) => {
            const on = p >= SPLIT.sweep[1] || (sweeping && split <= CHIP_AT[i]);
            (li as HTMLElement).dataset.on = on ? "1" : "0";
          });
        }

        if (cue.current) cue.current.style.opacity = String(1 - smooth(p, 0.0, 0.035));

        // Beat ticker (scene 02)
        if (labels.current) {
          const o = windowed(p, 0.19, 0.455, 0.01, 0.015);
          labels.current.style.opacity = String(o);
          labels.current.style.visibility = o < 0.002 ? "hidden" : "visible";
          Array.from(labels.current.children).forEach((li, i) => {
            const [a, b] = BEAT_LABELS[i].range;
            const active = p >= a && p < b;
            (li as HTMLElement).dataset.active = active ? "1" : p >= b ? "done" : "0";
          });
        }

        // Raw / Sample edit labels (scene 03)
        if (splitLabels.current) {
          const o = windowed(p, SPLIT.appear[0], 0.61, 0.016, 0.015);
          splitLabels.current.style.opacity = String(o);
          splitLabels.current.style.visibility = o < 0.002 ? "hidden" : "visible";
        }

        // Ready to publish (scene 04)
        if (ready.current && ring.current && tick.current) {
          const o = windowed(p, 0.795, 0.9, 0.012, 0.025);
          ready.current.style.opacity = String(o);
          ready.current.style.visibility = o < 0.002 ? "hidden" : "visible";
          const r = ramp(p, 0.8, 0.835);
          const t = ramp(p, 0.83, 0.855);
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
          style={{ opacity: i === 0 ? 1 : 0, transform: "translateY(var(--shift, 0px))", visibility: i === 0 ? "visible" : "hidden" }}
        >
          {b.children}
        </div>
      ))}

      {/* Scroll cue */}
      <div ref={cue} className="scroll-cue absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3">
        <span className="eyebrow text-mute">Scroll</span>
        <span aria-hidden className="block h-10 w-px overflow-hidden bg-white/10">
          <span className="scroll-cue-line block h-full w-full bg-bone/70" />
        </span>
      </div>

      {/* Beat ticker */}
      <div
        ref={labels}
        aria-hidden
        className="absolute bottom-7 left-5 hidden flex-col gap-1.5 font-mono text-[0.7rem] tracking-[0.12em] uppercase sm:left-8 md:flex"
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
        <span className="eyebrow absolute top-[11vh] left-[calc(50%+min(28vh,26vw))] text-tally">Sample edit</span>
      </div>

      {/* Scene 03: what the edit added, revealed as the divider passes */}
      <ul
        ref={chips}
        aria-hidden
        className="effect-chips absolute top-[36vh] left-[calc(50%+min(27vh,30vw))] flex flex-col gap-2.5"
        style={{ opacity: 0, visibility: "hidden" }}
      >
        {["Cuts on the beat", "Punch-in 122%", "Captions", "Colour grade"].map((c) => (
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

      {/* Ready to publish */}
      <div
        ref={ready}
        className="ready-pos absolute top-[40vh] left-[calc(50%+min(25vh,30vw))] flex items-center gap-5"
        style={{ opacity: 0, visibility: "hidden" }}
      >
        <span className="ready-dot relative grid size-28 place-items-center rounded-full">
          <svg viewBox="0 0 48 48" className="size-28 drop-shadow-[0_0_18px_rgba(255,106,31,0.45)]" aria-hidden>
            <circle cx="24" cy="24" r="20" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="2" />
            <circle
              ref={ring}
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#ff6a1f"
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
              stroke="#ff6a1f"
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
          <span className="eyebrow mt-2 block text-mute">1080 × 1920 · 0:08 · sample edit</span>
          <span className="mt-1 block text-[0.65rem] text-mute opacity-70">Footage: W. Rodríguez, CC BY 3.0 (credit in footer)</span>
        </span>
      </div>
    </div>
  );
}
