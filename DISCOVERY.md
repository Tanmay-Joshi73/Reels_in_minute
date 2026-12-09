# DISCOVERY — Reels in Minutes

Phase 0 output. Written before any 3D code. Dated 2026-12-09.

## 1. Architecture summary

| Item | Finding |
| --- | --- |
| Framework | Next.js **16.4.3**, **App Router** (`app/`), Turbopack. `next.config.ts` sets `cacheComponents: true`, `partialPrefetching: true`, and a Turbopack rule that runs `*.css` through `@tailwindcss/turbopack`. |
| React | 19.3.0 |
| Styling | Tailwind CSS v4 (`@theme` tokens in `app/globals.css`). No PostCSS config file; Tailwind runs through the Turbopack loader. |
| Icons | `lucide-react` (brand icons such as Instagram are not available in this version). |
| Fonts | `next/font/google`: Inter Tight, Instrument Serif, JetBrains Mono (self-hosted by Next at build time, `display: swap`). |
| Content | Single source of truth: `src/content/siteContent.ts` (rewritten in the previous redesign to contain only PDF facts). |
| Components | `src/components/{site,home,work,ui}`. Server components except `site/Header.tsx` (mobile menu) and `home/EnquiryForm.tsx`. |
| API routes | **None.** No `app/api`, no route handlers, no server actions. |
| Env vars | **None.** No `.env*` files, no `process.env` reads. |
| Database / email service / webhook | **None.** |
| Analytics | **None installed.** (The original layout had commented-out GA4 / Meta Pixel placeholders; they were never active and were dropped in the previous redesign.) |
| Node / tooling | Node 24.18.0, npm 11.16.0, ffmpeg 6.1.1 (libx264, libvpx-vp9, drawtext, ass/subtitles, lut3d, curves, eq, vignette, zoompan, xfade). Playwright Chromium 1194 cached in `~/.cache/ms-playwright`; Playwright package not installed. `gltf-transform` not installed (not needed: the plan uses procedural geometry, no GLB). No NVIDIA driver active, so headless QA will use SwiftShader. |
| Known issue | `next build` prints a Next.js security advisory for 16.4.3 (build still completes). Upgrade is recommended and is tracked separately from this work. |

## 2. Contact-form contract (must be preserved exactly)

There is **no backend endpoint**. The form is a client component (`src/components/home/EnquiryForm.tsx`) that assembles a plain-text brief and hands it to one of two channels the business already uses.

**Fields**

| name | type | required | default |
| --- | --- | --- | --- |
| `name` | text, `autocomplete=name` | yes | — |
| `phone` | tel, `autocomplete=tel` | yes | — |
| `event` | text ("Event or organisation") | yes | — |
| `date` | date | no | "To be confirmed" in the brief |
| `venue` | text | no | "Pune" in the brief |
| `type` | select: the 8 service names + "Something else" | no | first option |
| `reels` | select: "Not sure yet", "1 to 5 reels", "6 to 10 reels", "More than 10", "Multi-day / daily desk" | no | "Not sure yet" |
| `brief` | textarea | no | omitted from the brief when empty |

**Validation**: native HTML `required` on name, phone, event. No other validation.

**Payload** (plain text, newline-separated):

```
New enquiry from reelsinminutes.com

Name: …
Phone: …
Event / organisation: …
Date: … | To be confirmed
Venue / city: … | Pune
Type of reel: …
Reels needed: …
Brief: …            (only when filled)
```

**Submit channels** (chosen by which submit button was pressed, `submitter.value`):

1. `whatsapp` (primary): `window.open("https://wa.me/919766525043?text=" + encodeURIComponent(payload), "_blank", "noopener,noreferrer")`.
2. `email` (secondary): `window.location.href = "mailto:reelsinminutespune@gmail.com?subject=" + encodeURIComponent("Enquiry: {event} ({date})") + "&body=" + encodeURIComponent(payload)`.

**Success state**: the form is replaced by a `role="status"` panel ("Your brief is ready to send.") with channel-specific copy, a "Send by email instead" link (after WhatsApp) and an "Edit the brief" button that restores the form.

**Error state**: none exists today (there is no network request that can fail). The rebuild adds inline validation messages and a guarded fallback when `window.open` is blocked (popup blocker), keeping the same payload and both channels.

Other contact paths: floating WhatsApp link (`site/WhatsAppButton.tsx`, prefilled text), `tel:` and `mailto:` links, and the Instagram link and QR code.

## 3. Must preserve

- **Routes**: `/`, `/case-studies/[slug]` for the 5 slugs `sivru-fab-navratri-2026`, `dy-patil-akurdi`, `jugnu-drone-show`, `five-events-nine-nights`, `pune-metro` (statically generated via `generateStaticParams`), `/robots.txt`, `/sitemap.xml`.
- **SEO**: root `metadata` (title template, description, keywords, canonical, Open Graph + Twitter with `/images/og-image.jpg` 1200×630, `en_IN`, `metadataBase` `https://reelsinminutes.com`), per-case `generateMetadata`, `LocalBusiness` JSON-LD in the layout, `robots.ts`, `sitemap.ts`.
- **Contact**: the form contract above, the floating WhatsApp link, and all contact details below.
- **Analytics / API / env**: none to preserve.

## 4. Verified business facts (from `Reels-in-Minutes-Portfolio.pdf`)

Exactly as found. Anything not in the PDF is marked MISSING and must not be invented.

- **Name**: Reels in Minutes. "A sister brand of Reddy Arts Media LLP" / "A Reddy Arts Media LLP brand".
- **Tagline**: "Your reel is live before you leave."
- **Value proposition**: "Pune’s first instant content service. We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes, while the event is still running."
- **Promise**: 10–15 min "From the moment it happens to a finished reel in your hands."
- **Launched**: August 2026, Pune, Maharashtra. **Co-founders**: Nakul Reddy, Sameer Phalak. **Crew**: 10 to 15 members (shooters, editors and drone operators).
- **Process** (4 steps): Shoot on site (cinema cameras, gimbals and drones, crew sized to the event); Edit on site (editors at the venue, cutting while the event runs); Render in high quality (colour, sound, captions and branding, finished for vertical screens); Post instantly (delivered to your team or posted to your handles).
- **Services** (8): Event reels, Promotional reels, Drone reels, Corporate reels, Industrial reels, Documentary reels, Wedding reels, Daily reel desk.
- **Who we serve** (8): Industry & MIDC, Corporates, Expos & exhibitions, Events & festivals, Institutions, Weddings, Government & NGOs, Brands & startups.
- **Differentiators**: Speed with quality; Volume at once (up to five events at the same time); One crew; 23 years behind us (Reddy Arts Media, since 2003).
- **Numbers ("Two months in")**: 340+ reels produced, 19M+ reel views, 1M+ likes, 6,000+ organic Instagram followers. Source: @reels_in_minutes, August to October 2026. "Every number here is organic."
- **Selected work**: Sivru Fab Corner, D Y Patil Ground, Akurdi (Navratri 2026; 9 days, 8,000+ crowd per night, 10+ crew, live same-night reels); Jugnu Drone Show (Dagdusheth Halwai Ganpati, Ganeshotsav); Five events, nine nights (4–5 Garba events at once, every night of Navratri); D Y Patil, Akurdi (Indus Fiesta, Alumni Meet, Convocation; 16 reels over four days, October 2026); Pune Metro (ongoing).
- **Trusted by (logos)**: Honda BigWing, Pune Metro, Maharashtra Police, TEDx, D Y Patil Educational Complex, DY Patil Dnyansagar Incubation, Ramaastra Aerospace & Defence, Pravin Patil Productions, Iconic Events · BNK Group, Dream Story Events, Sivru Fab Corner, Stanvee.
- **Parent company**: Reddy Arts Media LLP, est. 2003; stats 23 / 06 / 05 / 04 years; client lists (education, industry, government & civic, concerts); leadership Raj Reddy, Nikhil Reddy, Nakul Reddy.
- **Tone of voice**: plain, confident, concrete, short sentences; no hype words.

**Contact details**

| Field | Value |
| --- | --- |
| Phone & WhatsApp | +91 97665 25043 |
| Alternate phone | +91 81809 72669 |
| Email | reelsinminutespune@gmail.com |
| Instagram | @reels_in_minutes — instagram.com/reels_in_minutes |
| Website | reelsinminutes.com |
| Location | Pune, Maharashtra, India |
| Street address | MISSING |
| Business hours | MISSING |
| Pricing | MISSING ("Rates on request") |
| Testimonials | MISSING |
| Other social (YouTube, LinkedIn, Facebook) | MISSING |

## 5. Real video assets

- **In the PDF**: none (static images only).
- **In the repo**: none. `public/videos/*.mp4` are 4-second synthetic motion graphics made by `scripts/generate_reels.py` (abstract shapes with baked-in, partly invented captions such as "14 MIN TURNAROUND"). They are not client work and are not used.
- **Real photos**: `public/images/team-stage-akurdi.jpg` (crew on stage at D Y Patil, Akurdi) and `public/images/reddy-arts-media-history.jpg` (aerial crowd, event unidentified).

Consequence: the 3D journey needs openly licensed demonstration footage (Phase 2), clearly labelled as a sample edit, never as client work.

## 6. Stock-source check

- Pexels and Pixabay return HTTP 403 to scripted requests (bot protection) and their APIs need keys. Not used; bot protection is not to be bypassed.
- Wikimedia Commons offers an open API with machine-readable licences. Footage is sourced there, preferring **CC0**.
