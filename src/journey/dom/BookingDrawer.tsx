"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { EnquiryForm } from "@/src/components/home/EnquiryForm";
import { journey } from "../store";

const OPEN_EVENT = "rim:book";

/** Ask the drawer to open (the opener gets focus back when it closes). */
export function openBooking(opener?: HTMLElement | null) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: opener ?? null }));
}

/**
 * Booking drawer: the enquiry form in a native modal <dialog>, so the visitor can book without
 * leaving the story. Escape, the close button or the backdrop close it; focus returns to the opener.
 * The story's scroll pauses while it is open. The form mounts only while open.
 */
export function BookingDrawer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = (e: Event) => {
      opener.current = (e as CustomEvent<HTMLElement | null>).detail;
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      journey.lenis?.stop();
    }
  }, [open]);

  const onClose = () => {
    journey.lenis?.start();
    setOpen(false);
    opener.current?.focus();
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
      aria-labelledby="booking-title"
      className="rim-drawer"
    >
      {open ? (
        <div className="rim-focus-light flex min-h-full flex-col gap-6 p-6 sm:p-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-tally-text">Book a shoot</p>
              <h2 id="booking-title" className="display mt-3 text-3xl sm:text-4xl">
                Tell us the date.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close booking"
              className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-bone/80 transition-colors hover:text-bone"
            >
              <X className="size-5" />
            </button>
          </div>
          <EnquiryForm idPrefix="drawer-" />
        </div>
      ) : null}
    </dialog>
  );
}
