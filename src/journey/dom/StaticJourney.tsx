"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { process } from "@/src/content/siteContent";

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

      <Beat id="moment" index="01" eyebrow="The raw moment" title="Every great reel starts with a moment." as="h1">
        <p>
          We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes, while your event is still
          running.
        </p>
        <div className="max-w-[18rem]">
          <ClickVideo name="raw" label="Raw clip" />
        </div>
      </Beat>

      <Beat id="craft" index="02" eyebrow="The creative process" title="Not just edited. Carefully crafted.">
        <ol className="grid gap-5 sm:grid-cols-2">
          {process.map((s, i) => (
            <li key={s.title} className="border-t border-line pt-4">
              <span className="font-mono text-xs text-tally">0{i + 1}</span>
              <p className="mt-2 font-medium text-bone">{s.title}</p>
              <p className="mt-1 text-sm">{s.text}</p>
            </li>
          ))}
        </ol>
      </Beat>

      <Beat id="transform" index="03" eyebrow="The transformation" title="One video. A whole new experience.">
        <p>The same eight seconds, before and after the edit. Sample edit of openly licensed footage (“Festival d’été de Québec” by Wilfredo Rodríguez, CC BY 3.0; full credit in the footer).</p>
        <div className="grid max-w-[30rem] grid-cols-2 gap-4">
          <ClickVideo name="raw" label="Raw clip" />
          <ClickVideo name="edited" label="Sample edit" />
        </div>
      </Beat>

      <Beat id="live" index="04" eyebrow="Ready to go live" title="Your story. Ready for the spotlight.">
        <p>Delivered to your team or posted straight to your handles, while people are still in the room.</p>
        <div className="mx-auto w-[min(17rem,70vw)] rounded-[2.2rem] border-[10px] border-[#2a2a31] bg-black p-0 shadow-2xl">
          <ClickVideo name="edited" label="Sample edit" rounded="rounded-[1.6rem]" />
        </div>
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
          <span className="text-tally">{index}</span> · {eyebrow}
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
