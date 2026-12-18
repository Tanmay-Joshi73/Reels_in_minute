// import Link from "next/link";
// import { work } from "@/src/content/siteContent";
import { site, whatsappLink } from "@/src/content/siteContent";
import { EnquiryForm } from "@/src/components/home/EnquiryForm";
import { EndState } from "@/src/journey/dom/EndState";

/** Scene 10: the journey hands off to normal document flow here. */
export function Scene10Contact() {
  const channels = [
    { label: "Phone & WhatsApp", value: site.contact.phonePrimary, href: whatsappLink("Hi Reels in Minutes, I'd like to discuss an event."), external: true },
    { label: "Alternate phone", value: site.contact.phoneSecondary, href: site.contact.phoneSecondaryHref },
    { label: "Email", value: site.contact.email, href: `mailto:${site.contact.email}` },
    { label: "Instagram", value: site.contact.instagramHandle, href: site.contact.instagramUrl, external: true },
  ];

  return (
    <section id="contact" aria-labelledby="contact-title" className="relative z-20 bg-gradient-to-b from-transparent via-ink/90 to-ink pt-[14vh] pb-24 max-md:pt-[10vh] max-md:pb-16">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <p className="eyebrow text-tally-text max-md:justify-center max-md:text-center">10 · Your turn · 00:00</p>
        <h2 data-scroll-velocity data-scroll-reveal="" id="contact-title" className="display mt-5 max-w-4xl text-[clamp(2.6rem,6.4vw,6rem)] max-md:mt-3 max-md:text-center max-md:text-[clamp(2.2rem,10vw,3.2rem)]">
          <span className="line-mask">
            <span className="line-1">Your moment</span>
          </span>{" "}
          <span className="line-mask">
            <span className="line-2">
              is <span className="accent">next.</span>
            </span>
          </span>
        </h2>
        <p className="reveal-field mt-6 max-w-2xl text-lg leading-relaxed text-bone/70 max-md:mx-auto max-md:mt-3 max-md:max-w-[22rem] max-md:text-center max-md:text-base max-md:text-balance">
          Tell us the date. We&apos;ll have it on the feed that night.
        </p>
        <EndState />

        <div className="mt-16 grid gap-6 max-md:mt-8 max-md:gap-4 lg:grid-cols-12">
          <div className="rim-focus-light rounded-xl border border-line bg-ink-2 p-6 max-md:p-4 sm:p-10 lg:col-span-8">
            <EnquiryForm />
          </div>

          <aside className="flex flex-col gap-6 lg:col-span-4" aria-label="Direct contact">
            <ul className="divide-y divide-line rounded-xl border border-line bg-ink/60 max-md:text-center">
              {channels.map((c) => (
                <li key={c.label} className="reveal-field">
                  <a
                    href={c.href}
                    {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="group flex flex-col gap-1 px-6 py-5 transition-colors hover:bg-white/[0.03] max-md:items-center max-md:px-4 max-md:py-3.5"
                  >
                    <span className="eyebrow text-mute">{c.label}</span>
                    <span className="text-lg font-medium break-all transition-colors group-hover:text-tally-text max-md:text-base">{c.value}</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </div>

        {/*
        <div id="selected-work" className="mt-20 grid scroll-mt-24 gap-8 border-t border-line pt-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h3 className="eyebrow text-mute">Selected work</h3>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-mute">
              {numbers.heading} {numbers.items.map((n) => `${n.value} ${n.label.toLowerCase()}`).slice(0, 2).join(", ")}.{" "}
              {numbers.source}
            </p>
          </div>
          <ul className="divide-y divide-line border-y border-line lg:col-span-8">
            {work.map((w) => (
              <li key={w.slug}>
                <Link
                  href={`/case-studies/${w.slug}`}
                  className="group flex items-baseline justify-between gap-6 py-4 transition-colors hover:text-tally-text"
                >
                  <span className="text-lg font-medium">{w.title}</span>
                  <span className="eyebrow shrink-0 text-mute group-hover:text-tally-text">{w.tag}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        */}
      </div>
    </section>
  );
}
