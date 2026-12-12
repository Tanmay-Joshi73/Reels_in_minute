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
  "mt-2 block w-full rounded-md border bg-ink px-4 py-3 text-[0.95rem] text-bone placeholder:text-mute/60 transition-colors focus:border-bone focus:outline-none focus-visible:ring-2 focus-visible:ring-tally focus-visible:ring-offset-2 focus-visible:ring-offset-ink aria-[invalid=true]:border-tally";
const labelCls = "eyebrow text-mute";

type State =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "sent"; channel: "whatsapp" | "email"; mailHref: string }
  | { kind: "blocked"; waHref: string; mailHref: string };

/**
 * Enquiry form. Contract preserved from the original site (see DISCOVERY.md §2):
 * no backend; the brief is assembled into a pre-filled WhatsApp message
 * (primary) or an email draft (secondary). Required: name, phone, event.
 */
export function EnquiryForm({ idPrefix = "" }: { idPrefix?: string } = {}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const formRef = useRef<HTMLFormElement>(null);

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

  function onSubmit(e: FormEvent<HTMLFormElement>) {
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
      window.location.href = mailHref;
      setState({ kind: "sent", channel, mailHref });
      return;
    }
    const win = window.open(waHref, "_blank");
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
        <h3 className="display mt-8 text-4xl">Your brief is ready to send.</h3>
        <p className="mt-4 max-w-md leading-relaxed text-mute">
          {state.channel === "whatsapp"
            ? "WhatsApp has opened with your details filled in. Press send there and we’ll reply with a plan and a quote."
            : "Your email app has opened with the brief. Press send there and we’ll reply with a plan and a quote."}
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
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-6 sm:grid-cols-2" aria-describedby={`${idPrefix}form-note`}>
      <TextField prefix={idPrefix} name="name" label="Your name" required autoComplete="name" error={errors.name} onBlur={onBlur} />
      <TextField prefix={idPrefix} name="phone" label="Phone" type="tel" required autoComplete="tel" inputMode="tel" error={errors.phone} onBlur={onBlur} />
      <TextField
        prefix={idPrefix}
        name="event"
        label="Event or organisation"
        required
        placeholder="e.g. Annual fest, product launch, wedding"
        error={errors.event}
        onBlur={onBlur}
        wide
      />
      <TextField prefix={idPrefix} name="date" label="Date" type="date" className="[color-scheme:dark]" />
      <TextField prefix={idPrefix} name="venue" label="Venue or city" placeholder="Pune" />
      <label className="reveal-field block">
        <span className={labelCls}>Type of reel</span>
        <select name="type" defaultValue={enquiryTypes[0]} className={`${field} border-line-strong`}>
          {enquiryTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="reveal-field block">
        <span className={labelCls}>Reels needed</span>
        <select name="reels" defaultValue={reelOptions[0]} className={`${field} border-line-strong`}>
          {reelOptions.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="reveal-field block sm:col-span-2">
        <span className={labelCls}>Anything else we should know</span>
        <textarea name="brief" rows={4} className={`${field} resize-y border-line-strong`} />
      </label>

      {state.kind === "blocked" ? (
        <div role="alert" className="flex gap-3 rounded-md border border-tally/40 bg-tally/[0.06] p-4 text-sm sm:col-span-2">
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

      <div className="reveal-field flex flex-col gap-3 pt-1 sm:col-span-2 sm:flex-row sm:items-center">
        <button
          type="submit"
          value="whatsapp"
          disabled={pending}
          className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-rim px-7 font-semibold text-bone transition-[transform,background-color] duration-300 hover:-translate-y-px hover:bg-[#bd2f2e] active:translate-y-0 disabled:opacity-60"
        >
          {pending ? "Opening WhatsApp…" : "Send on WhatsApp"}
          <ArrowUpRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
        <button
          type="submit"
          value="email"
          disabled={pending}
          className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-7 font-medium transition-colors hover:border-bone disabled:opacity-60"
        >
          Send by email
        </button>
      </div>
      <p id={`${idPrefix}form-note`} className="text-xs text-mute sm:col-span-2">
        * Required. Nothing is sent until you press send in WhatsApp or your email app.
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
  className = "",
  onBlur,
  ...rest
}: {
  name: string;
  label: string;
  prefix?: string;
  required?: boolean;
  error?: string;
  wide?: boolean;
  className?: string;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onBlur">) {
  const id = `${prefix}f-${name}`;
  return (
    <div className={`reveal-field ${wide ? "sm:col-span-2" : ""}`}>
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
