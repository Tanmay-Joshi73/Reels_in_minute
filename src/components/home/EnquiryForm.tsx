"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { enquiryTypes, site, whatsappLink } from "@/src/content/siteContent";

const reelOptions = ["Not sure yet", "1 to 5 reels", "6 to 10 reels", "More than 10", "Multi-day / daily desk"];

const field =
  "mt-2 block w-full rounded-[4px] border border-line-strong bg-ink px-4 py-3 text-[0.95rem] text-bone placeholder:text-mute/70 transition-colors focus:border-bone focus:outline-none";
const label = "eyebrow text-mute";

/**
 * Enquiry form. No backend: the brief is assembled into a pre-filled WhatsApp
 * message (primary) or an email draft (secondary), matching the channels the
 * business already uses.
 */
export function EnquiryForm() {
  const [sent, setSent] = useState<null | "whatsapp" | "email">(null);
  const [mailHref, setMailHref] = useState("");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const channel = submitter?.value === "email" ? "email" : "whatsapp";

    const lines = [
      "New enquiry from reelsinminutes.com",
      "",
      `Name: ${get("name")}`,
      `Phone: ${get("phone")}`,
      `Event / organisation: ${get("event")}`,
      `Date: ${get("date") || "To be confirmed"}`,
      `Venue / city: ${get("venue") || "Pune"}`,
      `Type of reel: ${get("type")}`,
      `Reels needed: ${get("reels")}`,
      ...(get("brief") ? [`Brief: ${get("brief")}`] : []),
    ];
    const text = lines.join("\n");

    const mailto = `mailto:${site.contact.email}?subject=${encodeURIComponent(
      `Enquiry: ${get("event") || "Event"} ${get("date") ? `(${get("date")})` : ""}`.trim(),
    )}&body=${encodeURIComponent(text)}`;
    setMailHref(mailto);

    if (channel === "email") {
      window.location.href = mailto;
    } else {
      window.open(whatsappLink(text), "_blank", "noopener,noreferrer");
    }
    setSent(channel);
  }

  if (sent) {
    return (
      <div role="status" className="flex min-h-[26rem] flex-col items-start justify-center">
        <span className="grid size-12 place-items-center rounded-full bg-tally text-white">
          <Check className="size-6" />
        </span>
        <h3 className="display mt-8 text-4xl">Your brief is ready to send.</h3>
        <p className="mt-4 max-w-md leading-relaxed text-mute">
          {sent === "whatsapp"
            ? "WhatsApp has opened with your details filled in. Press send there and we’ll reply with a plan and a quote."
            : "Your email app has opened with the brief. Press send there and we’ll reply with a plan and a quote."}
        </p>
        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm">
          {sent === "whatsapp" && mailHref ? (
            <a href={mailHref} className="underline decoration-line-strong underline-offset-4 hover:text-tally">
              Send by email instead
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => setSent(null)}
            className="underline decoration-line-strong underline-offset-4 hover:text-tally"
          >
            Edit the brief
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 sm:grid-cols-2">
      <label className="block">
        <span className={label}>Your name *</span>
        <input name="name" required autoComplete="name" className={field} />
      </label>
      <label className="block">
        <span className={label}>Phone *</span>
        <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" className={field} />
      </label>
      <label className="block sm:col-span-2">
        <span className={label}>Event or organisation *</span>
        <input name="event" required placeholder="e.g. Annual fest, product launch, wedding" className={field} />
      </label>
      <label className="block">
        <span className={label}>Date</span>
        <input name="date" type="date" className={`${field} [color-scheme:dark]`} />
      </label>
      <label className="block">
        <span className={label}>Venue or city</span>
        <input name="venue" placeholder="Pune" className={field} />
      </label>
      <label className="block">
        <span className={label}>Type of reel</span>
        <select name="type" defaultValue={enquiryTypes[0]} className={field}>
          {enquiryTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={label}>Reels needed</span>
        <select name="reels" defaultValue={reelOptions[0]} className={field}>
          {reelOptions.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className={label}>Anything else we should know</span>
        <textarea name="brief" rows={4} className={`${field} resize-y`} />
      </label>

      <div className="flex flex-col gap-3 pt-2 sm:col-span-2 sm:flex-row sm:items-center">
        <button
          type="submit"
          value="whatsapp"
          className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-tally px-7 font-medium text-white transition-colors hover:bg-[#ff6447]"
        >
          Send on WhatsApp
          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
        <button
          type="submit"
          value="email"
          className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-7 font-medium transition-colors hover:border-bone"
        >
          Send by email
        </button>
      </div>
    </form>
  );
}
