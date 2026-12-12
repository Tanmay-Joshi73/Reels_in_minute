"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { journey, subscribe } from "../store";
import { jumpTo } from "./jumpCut";
import { CHAPTERS, chapterAt } from "../timeline";
import { setActiveChapter } from "../storyMotion";
import { Logo } from "@/src/components/site/Logo";
import { SoundToggle } from "./SoundToggle";
import { BookingDrawer, openBooking } from "./BookingDrawer";
import { COLOUR_SCRIPT } from "../colourScript";
import { upgradeOn } from "../upgrades";
import { installMagnetic } from "./magnetic";

const BASE_CTA = COLOUR_SCRIPT.call.cta;
const CTA_LABELS = [...new Set(Object.values(COLOUR_SCRIPT).map((c) => c.cta))].filter((l) => l !== BASE_CTA);

/** Fixed minimal nav: logo, 7 chapter anchors, Skip story, Sound toggle, Book a shoot CTA, red progress bar, "01 / 07". */
export function JourneyNav({ animated }: { animated: boolean }) {
  const header = useRef<HTMLElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const cta = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (animated) {
      let shown = "";
      const contextual = upgradeOn("contextualCta");
      // Phones keep "Book a shoot" (the other labels are hidden below sm).
      const wide = window.matchMedia("(min-width: 640px)");
      const onWide = () => {
        shown = "";
        journey.invalidate();
      };
      wide.addEventListener("change", onWide);
      const uninstallMagnetic = installMagnetic();
      // Chapter shortcuts: Alt+ArrowDown / Alt+ArrowUp (with a modifier, so they never fire while
      // typing or with speech input; WCAG 2.1.4). Same jumps as the chapter links.
      const onKey = (e: KeyboardEvent) => {
        if (!upgradeOn("shortcuts") || !e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
        if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable='true'], dialog")) return;
        const index = CHAPTERS.findIndex((c) => c.id === chapterAt(journey.current).id);
        const next = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)))];
        if (next.index - 1 === index) return;
        e.preventDefault();
        if (next.id === "contact") void jumpTo(1, document.getElementById("contact"));
        else void jumpTo(next.anchor);
      };
      window.addEventListener("keydown", onKey);
      const unsubscribe = subscribe((p) => {
        if (header.current) header.current.dataset.solid = p > 0.94 ? "1" : "0";
        // Contextual CTA: the chapter's copy and glow (colourScript.ts). Every label sits in the same
        // grid cell, so the button keeps the width of the longest and nothing around it moves.
        const id = chapterAt(p).id;
        if (!contextual || !cta.current || id === shown) return;
        shown = id;
        const { glow } = COLOUR_SCRIPT[id];
        const label = wide.matches ? COLOUR_SCRIPT[id].cta : BASE_CTA;
        cta.current.style.setProperty("--cta-glow", glow);
        cta.current.querySelectorAll<HTMLElement>("[data-cta]").forEach((span) => {
          const active = span.dataset.cta === label;
          span.dataset.active = active ? "1" : "0";
          span.setAttribute("aria-hidden", active ? "false" : "true");
        });
      });
      return () => {
        unsubscribe();
        uninstallMagnetic();
        window.removeEventListener("keydown", onKey);
        wide.removeEventListener("change", onWide);
      };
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
    // Long jumps cut through a dark cover rather than fast-forwarding the story (jumpCut.ts).
    if (id === "contact") void jumpTo(1, document.getElementById("contact"));
    else void jumpTo(anchor);
    history.replaceState(null, "", `#${id}`);
  };

  const onCta = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (animated && upgradeOn("bookingDrawer") && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      openBooking(event.currentTarget);
      return;
    }
    go(event, "contact", 1);
  };

  return (
    <>
    <header
      ref={header}
      data-solid={animated ? "0" : "1"}
      className="fixed inset-x-0 top-0 z-40 transition-[background-color,backdrop-filter] duration-500 data-[solid=1]:bg-ink/90 data-[solid=1]:backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-[1540px] items-center justify-between gap-4 px-4 sm:h-[4.5rem] sm:px-8">
        <Logo priority />

        <nav aria-label="Story chapters" className="hidden xl:block">
          <ol aria-keyshortcuts="Alt+ArrowDown Alt+ArrowUp" className="flex items-center gap-5 text-[0.82rem] text-bone/65">
            {CHAPTERS.map((s) => (
              <li key={s.id}>
                <a
                  data-magnetic
                  data-story-chapter={s.index}
                  aria-current={s.index === 1 ? "step" : undefined}
                  href={`#${s.id}`}
                  onClick={(e) => go(e, s.id, s.anchor)}
                  className="group flex items-baseline gap-1.5 transition-colors hover:text-bone aria-[current=step]:font-medium aria-[current=step]:text-bone"
                >
                  <span className="font-mono text-[0.66rem] text-mute group-aria-[current=step]:text-tally-text">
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
            data-magnetic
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
            ref={cta}
            href="#contact"
            onClick={onCta}
            data-magnetic
            className="rim-cta inline-grid h-9 overflow-hidden items-center rounded-full bg-rim px-4 text-xs font-semibold text-bone transition-[translate,background-color,box-shadow] duration-300 hover:-translate-y-px hover:bg-[#bd2f2e] active:translate-y-0 sm:h-10 sm:px-5 sm:text-sm"
          >
            <span data-cta={BASE_CTA} data-active="1" className="col-start-1 row-start-1 text-center">
              {BASE_CTA}
            </span>
            {CTA_LABELS.map((label) => (
              <span key={label} data-cta={label} data-active="0" aria-hidden="true" className="col-start-1 row-start-1 hidden text-center sm:block">
                {label}
              </span>
            ))}
          </Link>
        </div>
      </div>
      <div className="h-[2px] w-full bg-white/[0.06]">
        <div ref={progress} data-story-progress className="h-[2px] w-full origin-left bg-tally" style={{ transform: "scaleX(0)" }} />
      </div>
    </header>
    {animated ? <BookingDrawer /> : null}
    </>
  );
}
