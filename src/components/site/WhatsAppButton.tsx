import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/src/content/siteContent";

/** Floating quick-contact button. Plain link, no client JavaScript. */
export function WhatsAppButton() {
  return (
    <a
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
