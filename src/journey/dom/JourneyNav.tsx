"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { goTo, journey, subscribe } from "../store";
import { SCENES, sceneAt } from "../timeline";
import { Logo } from "@/src/components/site/Logo";

/** Fixed minimal nav: logo, scene anchors, CTA, progress bar, scene counter. */
export function JourneyNav() {
  const bar = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const lastScene = useRef(0);
  const header = useRef<HTMLElement>(null);

  useEffect(
    () =>
      subscribe((p) => {
        if (bar.current) bar.current.style.transform = `scaleX(${p})`;
        const s = sceneAt(p);
        if (s.index !== lastScene.current) {
          lastScene.current = s.index;
          if (counter.current) counter.current.textContent = `0${s.index} / 05`;
          links.current.forEach((a, i) => {
            if (!a) return;
            if (i + 1 === s.index) a.setAttribute("aria-current", "step");
            else a.removeAttribute("aria-current");
          });
        }
        // Past the journey the nav gets a backdrop so content never runs under the line.
        if (header.current) header.current.dataset.solid = p > 0.93 || !journey.lenis ? "1" : "0";
      }),
    [],
  );

  // The floating WhatsApp button is hidden on the home page: the journey owns the
  // corners, and the contact section has WhatsApp built in.
  useEffect(() => {
    document.body.dataset.journey = "on";
    return () => void delete document.body.dataset.journey;
  }, []);

  const go = (e: React.MouseEvent, id: string, anchor: number) => {
    if (!journey.lenis && id !== "contact") return; // static mode: native anchors
    e.preventDefault();
    if (id === "contact") {
      const el = document.getElementById("contact");
      if (journey.lenis && el) journey.lenis.scrollTo(el, { duration: 2, offset: -40 });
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
      className="fixed inset-x-0 top-0 z-40 transition-[background-color,backdrop-filter] duration-500 data-[solid=1]:bg-ink/85 data-[solid=1]:backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-6 px-5 sm:h-[4.5rem] sm:px-8">
        <Logo priority />

        <nav aria-label="Journey" className="hidden lg:block">
          <ol className="flex items-center gap-7 text-sm text-bone/65">
            {SCENES.map((s, i) => (
              <li key={s.id}>
                <a
                  ref={(el) => {
                    links.current[i] = el;
                  }}
                  href={`#${s.id}`}
                  onClick={(e) => go(e, s.id, s.anchor)}
                  className="group flex items-baseline gap-2 transition-colors hover:text-bone aria-[current=step]:text-bone"
                >
                  <span className="font-mono text-[0.68rem] text-mute group-aria-[current=step]:text-tally">0{s.index}</span>
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="flex items-center gap-4">
          <span ref={counter} className="eyebrow text-mute tabular-nums" aria-live="off">
            01 / 05
          </span>
          <Link
            href="#contact"
            onClick={(e) => go(e, "contact", 1)}
            className="inline-flex h-10 items-center rounded-full bg-tally px-5 text-sm font-semibold text-ink transition-[transform,background-color] duration-300 hover:-translate-y-px hover:bg-[#ff7d3b] active:translate-y-0"
          >
            Start a reel
          </Link>
        </div>
      </div>
      <div className="h-px w-full bg-white/[0.06]">
        <div ref={bar} className="h-px w-full origin-left bg-tally" style={{ transform: "scaleX(0)" }} />
      </div>
    </header>
  );
}
