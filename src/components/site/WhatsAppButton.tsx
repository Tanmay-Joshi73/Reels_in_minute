"use client";

import { useEffect, useRef } from "react";
import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/src/content/siteContent";

/**
 * Floating quick-contact button. On phones it stays out of the story and only shows once the
 * contact form (#contact) is on screen; wider screens always show it. Pages without a contact
 * section show it everywhere.
 */
export function WhatsAppButton() {
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const button = link.current;
    if (!button) return;
    let target: HTMLElement | null = null;
    const observer = new IntersectionObserver((entries) => {
      const near = entries.some((e) => e.isIntersecting);
      button.toggleAttribute("data-away", !near);
    });
    // The contact section can mount later (the story swaps between its 3D and static versions).
    const attach = () => {
      const contact = document.getElementById("contact");
      if (contact === target) return;
      if (target) observer.unobserve(target);
      target = contact;
      if (contact) observer.observe(contact);
      else button.removeAttribute("data-away");
    };
    attach();
    const watcher = new MutationObserver(attach);
    watcher.observe(document.body, { childList: true, subtree: true });
    return () => {
      watcher.disconnect();
      observer.disconnect();
    };
  }, []);

  return (
    <a
      ref={link}
      data-away=""
      href={whatsappLink("Hi Reels in Minutes, I'd like to check crew availability for an event.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Reels in Minutes on WhatsApp"
      className="wa-float fixed right-4 bottom-4 z-40 grid size-13 place-items-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/40 transition-transform duration-300 hover:scale-105 sm:right-6 sm:bottom-6"
    >
      <MessageCircle aria-hidden className="size-6" />
    </a>
  );
}
