import Image from "next/image";
import { site } from "@/src/content/siteContent";
import { ButtonLink } from "../ui/ButtonLink";
import { Container } from "../ui/Section";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden border-b border-line">
      <Container className="grid items-center gap-14 pt-14 pb-16 sm:pt-20 lg:grid-cols-12 lg:gap-10 lg:pt-24 lg:pb-24">
        <div className="lg:col-span-7">
          <p className="anim-intro eyebrow flex items-center gap-3 text-mute">
            <span aria-hidden className="rec-dot size-2 rounded-full bg-tally" />
            Instant video production · {site.location}
          </p>

          <h1
            id="hero-title"
            className="anim-intro display mt-7 text-[clamp(3rem,8.4vw,7.4rem)] text-balance"
          >
            Your reel is live <span className="accent text-tally">before you leave.</span>
          </h1>

          <p className="anim-intro-late mt-8 max-w-xl text-lg leading-relaxed text-bone/70 sm:text-xl">
            We shoot, edit and post on site, and hand over finished reels within 10 to 15 minutes, while
            your event is still running.
          </p>

          <div className="anim-intro-late mt-10 flex flex-wrap gap-3">
            <ButtonLink href="/#contact">Book the crew</ButtonLink>
            <ButtonLink href="/#work" variant="ghost">
              See the work
            </ButtonLink>
          </div>

          <p className="anim-intro-late mt-14 max-w-md border-t border-line pt-5 text-sm leading-relaxed text-mute">
            A sister brand of <span className="text-bone/90">{site.parent.name}</span>, in film and media
            production since {site.parent.since}.
          </p>
        </div>

        <div className="anim-fade relative mx-auto w-full max-w-[22rem] sm:max-w-[24rem] lg:col-span-5 lg:mr-0">
          <ReelMonitor />
        </div>
      </Container>
    </section>
  );
}

/** A 9:16 recording monitor: the product, shown as it is made. */
function ReelMonitor() {
  return (
    <figure className="relative">
      <div className="viewfinder relative aspect-[9/16] overflow-hidden rounded-[10px] border border-line-strong bg-ink-3 shadow-2xl shadow-black/60">
        <Image
          src="/images/reddy-arts-media-history.jpg"
          alt="Aerial view of a large crowd at an outdoor event"
          fill
          preload
          sizes="(min-width: 1024px) 24rem, 90vw"
          className="object-cover object-[40%_50%]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-ink/50 via-transparent to-ink/85" />

        <div className="absolute inset-x-0 top-0 z-[3] flex items-center justify-between px-10 pt-[13px] font-mono text-[0.68rem] tracking-[0.12em] text-white/85 uppercase">
          <span className="flex items-center gap-2">
            <span className="rec-dot size-2 rounded-full bg-tally" />
            Rec
          </span>
          <span>9:16</span>
        </div>

        <figcaption className="absolute inset-x-0 bottom-0 z-[3] p-6 pb-9">
          <p className="eyebrow text-white/60">On site · Pune</p>
          <p className="mt-2 text-xl leading-snug font-medium text-white">Edited at the venue, while the event runs.</p>
          <div className="mt-5 h-[3px] w-full overflow-hidden rounded-full bg-white/20">
            <div className="anim-progress h-full w-full rounded-full bg-tally" />
          </div>
          <div className="mt-2 flex justify-between font-mono text-[0.66rem] text-white/60">
            <span>00:00</span>
            <span>Posted · 10–15 min</span>
          </div>
        </figcaption>
      </div>

      {/* Delivery card: what the client receives */}
      <div className="absolute top-[18%] -left-4 hidden rounded-md bg-bone px-4 py-3 text-ink shadow-xl shadow-black/40 sm:block lg:-left-16">
        <p className="font-mono text-[0.62rem] tracking-[0.14em] text-mute-dark uppercase">Delivered</p>
        <p className="mt-0.5 text-sm font-semibold">Finished reel, in your hands</p>
      </div>
    </figure>
  );
}
