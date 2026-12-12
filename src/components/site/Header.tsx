"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { nav } from "@/src/content/siteContent";
import { Logo } from "./Logo";

export function Header() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-ink/95">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-6 px-5 sm:h-[4.5rem] sm:px-8 lg:px-12">
        <Logo priority />

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-9 text-[0.92rem] text-bone/75">
            {nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="transition-colors hover:text-bone">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/#contact"
            className="hidden h-10 items-center gap-2 rounded-full bg-bone px-5 text-sm font-medium text-ink transition-colors hover:bg-white sm:inline-flex"
          >
            <span aria-hidden className="rec-dot size-1.5 rounded-full bg-tally" />
            Book the crew
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="grid size-10 place-items-center rounded-full border border-line-strong md:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 bg-ink md:hidden">
          <nav aria-label="Mobile" className="flex h-full flex-col justify-between px-5 pt-8 pb-10">
            <ul className="space-y-1">
              {nav.map((item, i) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-baseline gap-4 border-b border-line py-4 text-3xl font-medium tracking-tight"
                  >
                    <span className="font-mono text-xs text-tally-text">0{i + 1}</span>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href="/#contact"
              onClick={() => setOpen(false)}
              className="flex h-14 items-center justify-center rounded-full bg-tally text-base font-semibold text-ink"
            >
              Book the crew
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
