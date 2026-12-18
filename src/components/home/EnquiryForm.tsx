"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, TriangleAlert } from "lucide-react";
import { enquiryTypes, site, whatsappLink } from "@/src/content/siteContent";

const reelOptions = ["Not sure yet", "1 to 5 reels", "6 to 10 reels", "More than 10", "Multi-day / daily desk"];

const REQUIRED = {
  name: "Please tell us your name.",
  phone: "Please add a phone number so we can reply.",
  event: "Please name the event or organisation.",
} as const;
type Field = keyof typeof REQUIRED;

const field =
  "mt-2 block w-full min-w-0 rounded-md border bg-ink px-4 py-3 text-[0.95rem] max-md:mt-1.5 max-md:px-3 max-md:py-2.5 max-md:text-base text-bone placeholder:text-mute/60 transition-colors focus:border-bone focus:outline-none focus-visible:ring-2 focus-visible:ring-tally focus-visible:ring-offset-2 focus-visible:ring-offset-ink aria-[invalid=true]:border-tally";
const labelCls = "eyebrow text-mute";

type State =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "sent"; channel: "whatsapp" | "email"; mailHref: string }
  | { kind: "blocked"; waHref: string; mailHref: string }
  | { kind: "failed"; mailHref: string };

const PAYLOAD_KEYS = ["name", "phone", "email", "event", "date", "venue", "type", "reels", "brief", "company"] as const;

/** Emails the enquiry to the team through /api/enquiry (Brevo). Resolves true when it was accepted. */
async function sendEnquiry(data: FormData, channel: "whatsapp" | "email") {
  const payload: Record<string, string> = { channel };
  PAYLOAD_KEYS.forEach((k) => (payload[k] = String(data.get(k) ?? "")));
  try {
    const res = await fetch("/api/enquiry", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Enquiry form. Every valid submission is emailed to the team through
 * /api/enquiry (Brevo). "Send on WhatsApp" also opens a pre-filled WhatsApp
 * chat; "Send by email" sends directly, falling back to an email draft if the
 * server can't send. Required: name, phone, event.
 */
export function EnquiryForm({ idPrefix = "" }: { idPrefix?: string } = {}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [pendingChannel, setPendingChannel] = useState<"whatsapp" | "email">("whatsapp");
  const formRef = useRef<HTMLFormElement>(null);
  // Phones: the optional details fold away behind one toggle so the form fits about one screen.
  const [more, setMore] = useState(false);
  const extra = more ? "" : "max-md:hidden";

  const validate = (data: FormData) => {
    const next: Partial<Record<Field, string>> = {};
    (Object.keys(REQUIRED) as Field[]).forEach((k) => {
      if (!String(data.get(k) ?? "").trim()) next[k] = REQUIRED[k];
    });
    return next;
  };

  const onBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const k = e.target.name as Field;
    if (!(k in REQUIRED)) return;
    setErrors((prev) => ({ ...prev, [k]: e.target.value.trim() ? undefined : REQUIRED[k] }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const found = validate(data);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      (e.currentTarget.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }

    const get = (k: string) => String(data.get(k) ?? "").trim();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const channel = submitter?.value === "email" ? "email" : "whatsapp";

    const text = [
      "New enquiry from reelsinminutes.com",
      "",
      `Name: ${get("name")}`,
      `Phone: ${get("phone")}`,
      ...(get("email") ? [`Email: ${get("email")}`] : []),
      `Event / organisation: ${get("event")}`,
      `Date: ${get("date") || "To be confirmed"}`,
      `Venue / city: ${get("venue") || "Pune"}`,
      `Type of reel: ${get("type")}`,
      `Reels needed: ${get("reels")}`,
      ...(get("brief") ? [`Brief: ${get("brief")}`] : []),
    ].join("\n");

    const mailHref = `mailto:${site.contact.email}?subject=${encodeURIComponent(
      `Enquiry: ${get("event") || "Event"} ${get("date") ? `(${get("date")})` : ""}`.trim(),
    )}&body=${encodeURIComponent(text)}`;
    const waHref = whatsappLink(text);

    setState({ kind: "pending" });
    if (channel === "email") {
      const ok = await sendEnquiry(data, "email");
      setState(ok ? { kind: "sent", channel, mailHref } : { kind: "failed", mailHref });
      return;
    }
    // Open WhatsApp synchronously (popup blockers), then email the team a copy in the background.
    const win = window.open(waHref, "_blank");
    void sendEnquiry(data, "whatsapp");
    if (!win) {
      setState({ kind: "blocked", waHref, mailHref });
      return;
    }
    win.opener = null;
    setState({ kind: "sent", channel, mailHref });
  }

  if (state.kind === "sent") {
    return (
      <div role="status" className="flex min-h-[24rem] flex-col items-start justify-center">
        <span className="grid size-12 place-items-center rounded-full bg-tally text-ink">
          <Check className="size-6" />
        </span>
        <h3 className="display mt-8 text-4xl">
          {state.channel === "whatsapp" ? "Your brief is ready to send." : "Your enquiry is with us."}
        </h3>
        <p className="mt-4 max-w-md leading-relaxed text-mute">
          {state.channel === "whatsapp"
            ? "WhatsApp has opened with your details filled in. Press send there and we’ll reply with a plan and a quote."
            : "Thanks. We’ve received your brief and will reply with a plan and a quote, usually within a few hours."}
        </p>
        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm">
          {state.channel === "whatsapp" ? (
            <a href={state.mailHref} className="underline decoration-line-strong underline-offset-4 hover:text-tally-text">
              Send by email instead
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => setState({ kind: "idle" })}
            className="underline decoration-line-strong underline-offset-4 hover:text-tally-text"
          >
            Edit the brief
          </button>
        </div>
      </div>
    );
  }

  const pending = state.kind === "pending";

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="relative grid grid-cols-2 gap-6 max-md:gap-x-3 max-md:gap-y-4" aria-describedby={`${idPrefix}form-note`}>
      <TextField prefix={idPrefix} name="name" label="Your name" required autoComplete="name" error={errors.name} onBlur={onBlur} wide />
      <TextField prefix={idPrefix} name="phone" label="Phone" type="tel" required autoComplete="tel" inputMode="tel" error={errors.phone} onBlur={onBlur} />
      <TextField prefix={idPrefix} name="email" label="Email" type="email" autoComplete="email" placeholder="Optional" span="md:col-span-2" />
      {/* Spam trap: hidden from people, filled in by bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <TextField
        prefix={idPrefix}
        name="event"
        label="Event or organisation"
        required
        placeholder="e.g. Annual fest, product launch, wedding"
        error={errors.event}
        onBlur={onBlur}
        wide
        span="col-span-2"
      />
      <TextField prefix={idPrefix} name="date" label="Date" type="date" className="[color-scheme:dark]" />
      <TextField prefix={idPrefix} name="venue" label="Venue or city" placeholder="Pune" />
      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(true)}
        className={`col-span-2 -my-1 justify-self-center text-sm font-medium text-tally-text underline decoration-tally/40 underline-offset-4 md:hidden ${more ? "hidden" : ""}`}
      >
        + Add reel type, quantity and notes
      </button>
      <label className={`reveal-field block ${extra}`}>
        <span className={labelCls}>Type of reel</span>
        <select name="type" defaultValue={enquiryTypes[0]} className={`${field} border-line-strong`}>
          {enquiryTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className={`reveal-field block ${extra}`}>
        <span className={labelCls}>Reels needed</span>
        <select name="reels" defaultValue={reelOptions[0]} className={`${field} border-line-strong`}>
          {reelOptions.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className={`reveal-field col-span-2 block ${extra}`}>
        <span className={labelCls}>Anything else we should know</span>
        <textarea name="brief" rows={4} className={`${field} resize-y border-line-strong max-md:h-20`} />
      </label>

      {state.kind === "failed" ? (
        <div role="alert" className="col-span-2 flex gap-3 rounded-md border border-tally/40 bg-tally/[0.06] p-4 text-sm">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-tally-text" />
          <p className="leading-relaxed">
            We couldn’t send your enquiry just now.{" "}
            <a href={state.mailHref} className="font-medium underline underline-offset-4 hover:text-tally-text">
              Send it from your email app
            </a>{" "}
            or use the WhatsApp button.
          </p>
        </div>
      ) : null}

      {state.kind === "blocked" ? (
        <div role="alert" className="col-span-2 flex gap-3 rounded-md border border-tally/40 bg-tally/[0.06] p-4 text-sm">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-tally-text" />
          <p className="leading-relaxed">
            Your browser blocked WhatsApp from opening.{" "}
            <a href={state.waHref} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4 hover:text-tally-text">
              Open WhatsApp with your brief
            </a>{" "}
            or{" "}
            <a href={state.mailHref} className="font-medium underline underline-offset-4 hover:text-tally-text">
              send it by email
            </a>
            .
          </p>
        </div>
      ) : null}

      <div className="reveal-field col-span-2 flex flex-col gap-3 pt-1 sm:flex-row sm:items-center max-md:gap-2.5">
        <button
          type="submit"
          value="whatsapp"
          disabled={pending}
          onClick={() => setPendingChannel("whatsapp")}
          className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-rim px-7 font-semibold text-bone transition-[transform,background-color] duration-300 hover:-translate-y-px hover:bg-[#bd2f2e] active:translate-y-0 disabled:opacity-60"
        >
          {pending && pendingChannel === "whatsapp" ? "Opening WhatsApp…" : "Send on WhatsApp"}
          <ArrowUpRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
        <button
          type="submit"
          value="email"
          disabled={pending}
          onClick={() => setPendingChannel("email")}
          className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-7 font-medium transition-colors hover:border-bone disabled:opacity-60"
        >
          {pending && pendingChannel === "email" ? "Sending…" : "Send by email"}
        </button>
      </div>
      <p id={`${idPrefix}form-note`} className="col-span-2 text-xs text-mute max-md:-mt-1 max-md:text-center">
        * Required. Your enquiry is emailed to our team either way; WhatsApp also opens a chat with us.
      </p>
    </form>
  );
}

function TextField({
  name,
  label,
  prefix = "",
  required,
  error,
  wide,
  span,
  className = "",
  onBlur,
  ...rest
}: {
  name: string;
  label: string;
  prefix?: string;
  required?: boolean;
  error?: string;
  /** Full width at every size (wide is full width on phones only). */
  wide?: boolean;
  span?: string;
  className?: string;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onBlur">) {
  const id = `${prefix}f-${name}`;
  return (
    <div className={`reveal-field min-w-0 ${span ?? (wide ? "max-md:col-span-2" : "")}`}>
      <label htmlFor={id} className={labelCls}>
        {label}
        {required ? " *" : ""}
      </label>
      <input
        id={id}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onBlur={onBlur}
        className={`${field} border-line-strong ${className}`}
        {...rest}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-tally-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
