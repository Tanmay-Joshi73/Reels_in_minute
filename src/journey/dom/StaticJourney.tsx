"use client";

import { StaticProofGallery } from "../scenes/ProofWall";
import { useState } from "react";
import { RippleLogoMarquee } from "../scenes/Scene08Ripple";
import { Play } from "lucide-react";
import { numbers, process, rippleProof, stagePanels } from "@/src/content/siteContent";

/**
 * Reduced-motion / no-WebGL version of the journey: the same five beats as a
 * static, stacked sequence with posters and click-to-play videos.
 */
export function StaticJourney({ notice }: { notice?: string }) {
  return (
    <div className="relative z-10 pt-24">
      {notice ? (
        <p role="status" className="mx-auto max-w-[1320px] px-5 text-sm text-mute sm:px-8 lg:px-12">
          {notice}
        </p>
      ) : null}

      <Beat id="call" index="01" eyebrow="The call" title="Your reel is live before you leave." as="h1">
        <p>
          We shoot and edit on site. Get your finished reels in 10 to 15 minutes, while the event is still running.
        </p>
      </Beat>

      <Beat id="arrive" index="02" eyebrow="The arrival" title="A full crew. Not a guy with a phone.">
        <p>
          Shooters, an on-site editor and a drone operator, sized to your event. Backed by Reddy Arts Media, in
          production since 2003.
        </p>
      </Beat>

      <Beat id="moment" index="03" eyebrow="The moment" title="The moment happens once. We're already rolling.">
        <p>The second it happens, the 15-minute clock starts.</p>
        <div className="max-w-[18rem]">
          <ClickVideo name="raw" label="Raw clip" />
        </div>
      </Beat>

      <Beat id="craft" index="04–05" eyebrow="The handoff & craft" title="Cinema quality, cut in minutes.">
        <p>
          Our editor sits at your venue, so footage moves from camera to cut in seconds — cuts on the beat, Hinglish
          captions, colour grade and your branding.
        </p>
        <ol className="grid gap-5 sm:grid-cols-2">
          {process.map((s, i) => (
            <li key={s.title} className="border-t border-line pt-4">
              <span className="font-mono text-xs text-tally-text">0{i + 1}</span>
              <p className="mt-2 font-medium text-bone">{s.title}</p>
              <p className="mt-1 text-sm">{s.text}</p>
            </li>
          ))}
        </ol>
      </Beat>

      <Beat id="transform" index="06" eyebrow="The transform" title="Same moment. Completely different story.">
        <p>From raw footage to a finished, branded reel, while the people in it are still in the room.</p>
        <div className="grid max-w-[30rem] grid-cols-2 gap-4">
          <ClickVideo name="raw" label="Raw clip" />
          <ClickVideo name="edited" label="Sample edit" />
        </div>
      </Beat>

      <Beat id="drop" index="07" eyebrow="The drop · 14 min 12 s" title="Your reel is live before you leave.">
        <p>
          14 minutes after the moment, it&apos;s on your phone and on your feed, while your guests are still here to
          share it.
        </p>
        <div className="mx-auto w-[min(17rem,70vw)] rounded-[2.2rem] border-[8px] border-transparent bg-[url(/models/rim-titanium-phone.webp)] bg-[length:100%_100%] bg-origin-border p-0 shadow-2xl">
          <ClickVideo name="edited" label="Sample edit" rounded="rounded-[1.6rem]" />
        </div>
      </Beat>

      <Beat id="proof" index="08–09" eyebrow={`The ripple · ${numbers.heading}`} title="Shared while it still matters.">
        <p>
          {rippleProof.note}
        </p>
        <div className="grid grid-cols-2 gap-4">
          {numbers.items.map((n) => (
            <div key={n.label} className="rounded-xl border border-line bg-ink-2 p-4">
              <p className="display text-2xl text-tally-text">{n.value}</p>
              <p className="mt-1 text-xs text-mute">{n.label}</p>
            </div>
          ))}
        </div>
        <StaticProofGallery />
        <RippleLogoMarquee />
        <ul className="grid gap-3 sm:grid-cols-2">
          {stagePanels.map((sp) => (
            <li key={sp.id} className="rounded-xl border border-line bg-ink-2 p-4">
              <p className="font-mono text-[0.65rem] text-tally-text uppercase">{sp.sector}</p>
              <p className="mt-1 text-sm font-semibold text-bone">{sp.headline}</p>
              <p className="mt-1 font-mono text-xs text-mute">{sp.clients}</p>
            </li>
          ))}
        </ul>
      </Beat>
    </div>
  );
}

function Beat({
  id,
  index,
  eyebrow,
  title,
  as: H = "h2",
  children,
}: {
  id: string;
  index: string;
  eyebrow: string;
  title: string;
  as?: "h1" | "h2";
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto grid max-w-[1320px] gap-10 border-b border-line px-5 py-20 sm:px-8 lg:grid-cols-12 lg:px-12">
      <div className="lg:col-span-5">
        <p className="eyebrow text-mute">
          <span className="text-tally-text">{index}</span> · {eyebrow}
        </p>
        <H className="display mt-5 text-[clamp(2.2rem,5vw,4.4rem)] text-balance">{title}</H>
      </div>
      <div className="space-y-8 text-lg leading-relaxed text-bone/70 lg:col-span-6 lg:col-start-7">{children}</div>
    </section>
  );
}

function ClickVideo({ name, label, rounded = "rounded-lg" }: { name: "raw" | "edited"; label: string; rounded?: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <figure>
      <div className={`relative aspect-[9/16] overflow-hidden bg-ink-2 ${rounded}`}>
        {playing ? (
          <video className="h-full w-full object-cover" controls autoPlay muted loop playsInline poster={`/media/${name}.webp`}>
            <source src={`/media/${name}-720.mp4`} type="video/mp4" />
            <source src={`/media/${name}-720.webm`} type="video/webm" />
          </video>
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 grid place-items-center"
            aria-label={`Play ${label.toLowerCase()}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/media/${name}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
            <span className="relative grid size-14 place-items-center rounded-full bg-ink/70 text-bone ring-1 ring-white/20 transition-colors group-hover:bg-tally group-hover:text-ink">
              <Play className="size-5" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="eyebrow mt-3 text-mute">{label}</figcaption>
    </figure>
  );
}
