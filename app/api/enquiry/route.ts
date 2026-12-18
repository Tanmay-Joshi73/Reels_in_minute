/**
 * Contact-form enquiries → email via Brevo's SMTP relay.
 * Env (in .env.local locally, in the host's settings in production):
 *   BREVO_SMTP_HOST, BREVO_SMTP_PORT, BREVO_SMTP_USER, BREVO_SMTP_PASS,
 *   ENQUIRY_TO_EMAIL, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME
 * The sender address must be a verified sender (or on a verified domain) in Brevo.
 */
import nodemailer from "nodemailer";

const FIELDS = {
  name: { label: "Name", max: 120, required: true },
  phone: { label: "Phone", max: 40, required: true },
  email: { label: "Email", max: 200, required: false },
  event: { label: "Event / organisation", max: 200, required: true },
  date: { label: "Date", max: 40, required: false },
  venue: { label: "Venue / city", max: 200, required: false },
  type: { label: "Type of reel", max: 120, required: false },
  reels: { label: "Reels needed", max: 120, required: false },
  brief: { label: "Brief", max: 4000, required: false },
} as const;
type Key = keyof typeof FIELDS;

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

// Light per-instance throttle: 5 enquiries per IP per 10 minutes.
const hits = new Map<string, number[]>();
function throttled(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(request: Request) {
  const smtpUser = process.env.BREVO_SMTP_USER;
  const smtpPass = process.env.BREVO_SMTP_PASS;
  const to = process.env.ENQUIRY_TO_EMAIL ?? "reelsinminutespune@gmail.com";
  const senderEmail = process.env.BREVO_SENDER_EMAIL ?? to;
  const senderName = process.env.BREVO_SENDER_NAME ?? "Reels in Minutes website";
  if (!smtpUser || !smtpPass) return Response.json({ ok: false, error: "not_configured" }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // Honeypot: real visitors never fill this hidden field.
  if (String(body.company ?? "").trim()) return Response.json({ ok: true });

  const data = {} as Record<Key, string>;
  for (const key of Object.keys(FIELDS) as Key[]) {
    const value = String(body[key] ?? "").trim().slice(0, FIELDS[key].max);
    if (FIELDS[key].required && !value) {
      return Response.json({ ok: false, error: "missing_field", field: key }, { status: 422 });
    }
    data[key] = value;
  }
  if (data.email && !EMAIL_RE.test(data.email)) {
    return Response.json({ ok: false, error: "invalid_email", field: "email" }, { status: 422 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (throttled(ip)) return Response.json({ ok: false, error: "rate_limited" }, { status: 429 });

  const via = body.channel === "whatsapp" ? "WhatsApp button (they were also sent to WhatsApp)" : "Send by email";
  const rows = (Object.keys(FIELDS) as Key[]).filter((k) => data[k]);
  const text = [
    "New enquiry from reelsinminutes.com",
    "",
    ...rows.map((k) => `${FIELDS[k].label}: ${data[k]}`),
    "",
    `Submitted via: ${via}`,
  ].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#111">
<h2 style="margin:0 0 16px">New enquiry from reelsinminutes.com</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows
    .map(
      (k) =>
        `<tr><td style="color:#666;vertical-align:top;white-space:nowrap">${FIELDS[k].label}</td><td style="white-space:pre-wrap">${esc(data[k])}</td></tr>`,
    )
    .join("")}</table>
<p style="color:#888;font-size:13px;margin-top:20px">Submitted via: ${esc(via)}</p></div>`;

  const subject = `Enquiry: ${data.event}${data.date ? ` (${data.date})` : ""} from ${data.name}`;

  try {
    const transport = nodemailer.createTransport({
      host: process.env.BREVO_SMTP_HOST ?? "smtp-relay.brevo.com",
      port: Number(process.env.BREVO_SMTP_PORT ?? 587),
      secure: false, // STARTTLS on 587
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    const info = await transport.sendMail({
      from: { name: senderName, address: senderEmail },
      to: { name: "Reels in Minutes", address: to },
      ...(data.email ? { replyTo: { name: data.name, address: data.email } } : {}),
      subject,
      text,
      html,
    });
    console.info("Brevo accepted enquiry", { to, messageId: info.messageId, response: info.response });
  } catch (err) {
    console.error("Brevo SMTP send error", err);
    return Response.json({ ok: false, error: "send_failed" }, { status: 502 });
  }

  return Response.json({ ok: true });
}
