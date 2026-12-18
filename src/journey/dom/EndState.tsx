"use client";

import { RotateCcw } from "lucide-react";
import { journey } from "../store";
import { upgradeOn } from "../upgrades";
import { jumpTo } from "./jumpCut";

/** After the story: replay it or book (focuses the form below). */
export function EndState() {
  if (!upgradeOn("endState")) return null;

  const replay = () => {
    if (journey.lenis) void jumpTo(0);
    else window.scrollTo({ top: 0 });
    history.replaceState(null, "", location.pathname + location.search);
  };

  const book = () => {
    const first = document.getElementById("f-name");
    first?.scrollIntoView({ block: "center", behavior: "smooth" });
    first?.focus({ preventScroll: true });
  };

  const chip =
    "inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-sm text-bone/85 transition-colors hover:border-bone/60 hover:text-bone";

  return (
    <nav aria-label="What next" className="mt-8 flex flex-wrap gap-3 max-md:mt-6 max-md:justify-center">
      <button type="button" data-magnetic onClick={replay} className={chip}>
        <RotateCcw className="size-4" aria-hidden />
        Replay the story
      </button>
      {/*
      <a
        data-magnetic
        href="#selected-work"
        onClick={(e) => {
          const el = document.getElementById("selected-work");
          if (!journey.lenis || !el) return;
          e.preventDefault();
          journey.lenis.scrollTo(el, { offset: -80, duration: 1.2 });
        }}
        className={chip}
      >
        See the work
      </a>
      */}
      <button type="button" data-magnetic onClick={book} className={`${chip} border-transparent bg-rim font-semibold text-bone hover:bg-[#bd2f2e]`}>
        Book a shoot
      </button>
    </nav>
  );
}
