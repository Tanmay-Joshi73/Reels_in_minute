"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { allowTravel, goTo, journey, subscribe } from "../store";
import { CHAPTERS } from "../timeline";
import { setActiveChapter } from "../storyMotion";
import { Logo } from "@/src/components/site/Logo";
import { CHAPTER_SCROLL_DURATION } from "@/src/components/motion/scrollSettings";
import { SoundToggle } from "./SoundToggle";

/** Fixed minimal nav: logo, 7 chapter anchors, Skip story, Sound toggle, Book a shoot CTA, red progress bar, "01 / 07". */
export function JourneyNav({ animated }: { animated: boolean }) {
  const header = useRef<HTMLElement>(null);
  const progress = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (animated) {
      return subscribe((p) => {
        if (header.current) header.current.dataset.solid = p > 0.94 ? "1" : "0";
      });
    }

    let frame = 0;
    let active = 0;
    const update = () => {
      frame = 0;
      const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (progress.current) progress.current.style.transform = `scaleX(${window.scrollY / range})`;
      const chapter = [...CHAPTERS].reverse().find(({ id }) => {
        const section = document.getElementById(id);
        return section && section.getBoundingClientRect().top <= window.innerHeight * 0.35;
      });
      const next = chapter?.index ?? 1;
      if (next !== active) {
        active = next;
        setActiveChapter(active);
      }
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [animated]);

  const go = (event: React.MouseEvent, id: string, anchor: number) => {
    if (!animated || !journey.lenis || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (id === "contact") {
      const contact = document.getElementById("contact");
      if (contact) {
        allowTravel();
        journey.lenis.scrollTo(contact, { duration: CHAPTER_SCROLL_DURATION, offset: -40 });
      }
    } else {
      goTo(anchor);
    }
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <header
      ref={header}
      data-solid={animated ? "0" : "1"}
      className="fixed inset-x-0 top-0 z-40 transition-[background-color,backdrop-filter] duration-500 data-[solid=1]:bg-ink/90 data-[solid=1]:backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-[1540px] items-center justify-between gap-4 px-4 sm:h-[4.5rem] sm:px-8">
        <Logo priority />

        <nav aria-label="Story chapters" className="hidden xl:block">
          <ol className="flex items-center gap-5 text-[0.82rem] text-bone/65">
            {CHAPTERS.map((s) => (
              <li key={s.id}>
                <a
                  data-story-chapter={s.index}
                  aria-current={s.index === 1 ? "step" : undefined}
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
          <span data-story-counter className="eyebrow text-mute tabular-nums" aria-live="off">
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
        <div ref={progress} data-story-progress className="h-[2px] w-full origin-left bg-tally" style={{ transform: "scaleX(0)" }} />
      </div>
    </header>
  );
}
