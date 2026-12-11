"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { goTo, journey, subscribe } from "../store";
import { CHAPTERS, chapterAt } from "../timeline";
import { Logo } from "@/src/components/site/Logo";
import { SoundToggle } from "./SoundToggle";

/** Fixed minimal nav: logo, 7 chapter anchors, Skip story, Sound toggle, Book a shoot CTA, red progress bar, "01 / 07". */
export function JourneyNav() {
  const bar = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const lastChapter = useRef(0);
  const header = useRef<HTMLElement>(null);

  useEffect(
    () =>
      subscribe((p) => {
        if (bar.current) bar.current.style.transform = `scaleX(${p})`;
        const c = chapterAt(p);
        if (c.index !== lastChapter.current) {
          lastChapter.current = c.index;
          if (counter.current) counter.current.textContent = `0${c.index} / 07`;
          links.current.forEach((a, i) => {
            if (!a) return;
            if (i + 1 === c.index) a.setAttribute("aria-current", "step");
            else a.removeAttribute("aria-current");
          });
        }
        if (header.current) header.current.dataset.solid = p > 0.94 || !journey.lenis ? "1" : "0";
      }),
    [],
  );

  const go = (e: React.MouseEvent, id: string, anchor: number) => {
    if (!journey.lenis && id !== "contact") return;
    e.preventDefault();
    if (id === "contact") {
      const el = document.getElementById("contact");
      if (journey.lenis && el) journey.lenis.scrollTo(el, { duration: 1.6, offset: -40 });
      else el?.scrollIntoView({ behavior: "smooth" });
    } else {
      goTo(anchor);
    }
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <header
      ref={header}
      data-solid="0"
      className="fixed inset-x-0 top-0 z-40 transition-[background-color,backdrop-filter] duration-500 data-[solid=1]:bg-ink/90 data-[solid=1]:backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-[1540px] items-center justify-between gap-4 px-4 sm:h-[4.5rem] sm:px-8">
        <Logo priority />

        <nav aria-label="Story chapters" className="hidden xl:block">
          <ol className="flex items-center gap-5 text-[0.82rem] text-bone/65">
            {CHAPTERS.map((s, i) => (
              <li key={s.id}>
                <a
                  ref={(el) => {
                    links.current[i] = el;
                  }}
                  href={`#${s.id}`}
                  onClick={(e) => go(e, s.id, s.anchor)}
                  className="group flex items-baseline gap-1.5 transition-colors hover:text-bone aria-[current=step]:font-medium aria-[current=step]:text-bone"
                >
                  <span className="font-mono text-[0.66rem] text-mute group-aria-[current=step]:text-tally">
                    0{s.index}
                  </span>
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <a
            href="#contact"
            onClick={(e) => go(e, "contact", 1)}
            className="hidden font-mono text-[0.68rem] tracking-wider text-mute uppercase transition-colors hover:text-bone md:inline-block"
          >
            Skip story →
          </a>
          <SoundToggle />
          <span ref={counter} className="eyebrow text-mute tabular-nums" aria-live="off">
            01 / 07
          </span>
          <Link
            href="#contact"
            onClick={(e) => go(e, "contact", 1)}
            className="inline-flex h-9 items-center rounded-full bg-tally px-4 text-xs font-semibold text-bone transition-[transform,background-color] duration-300 hover:-translate-y-px hover:bg-rim active:translate-y-0 sm:h-10 sm:px-5 sm:text-sm"
          >
            Book a shoot
          </Link>
        </div>
      </div>
      <div className="h-[2px] w-full bg-white/[0.06]">
        <div ref={bar} className="h-[2px] w-full origin-left bg-tally" style={{ transform: "scaleX(0)" }} />
      </div>
    </header>
  );
}
