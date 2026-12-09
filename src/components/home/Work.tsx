import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { site, work, type WorkItem } from "@/src/content/siteContent";
import { ButtonLink } from "../ui/ButtonLink";
import { Container, SectionHeader } from "../ui/Section";
import { WorkFrame } from "../work/WorkFrame";

export function Work() {
  const [featured, ...rest] = work;
  // Alternating wide / narrow columns for an editorial rhythm.
  const spans = ["lg:col-span-7", "lg:col-span-5", "lg:col-span-5", "lg:col-span-7"];

  return (
    <section id="work" aria-labelledby="work-title" className="py-24 sm:py-32">
      <Container>
        <SectionHeader
          index="01"
          label="Selected work"
          title={
            <span id="work-title">
              Proven at <span className="accent">full scale.</span>
            </span>
          }
        />

        <FeaturedCase item={featured} />

        <ul className="mt-6 grid gap-6 lg:grid-cols-12">
          {rest.map((item, i) => (
            <li key={item.slug} className={`reveal ${spans[i % spans.length]}`}>
              <WorkCard item={item} index={i + 1} />
            </li>
          ))}
        </ul>

        <div className="reveal mt-14 flex flex-col items-start justify-between gap-6 border-t border-line pt-8 sm:flex-row sm:items-center">
          <p className="max-w-md text-mute">
            Every reel we make is on our Instagram handle. Watch them where they were meant to be seen.
          </p>
          <ButtonLink href={site.contact.instagramUrl} external variant="ghost">
            Watch on Instagram
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}

function FeaturedCase({ item }: { item: WorkItem }) {
  return (
    <Link
      href={`/case-studies/${item.slug}`}
      className="group reveal mt-16 grid overflow-hidden rounded-md border border-line bg-ink-2 transition-colors duration-500 hover:border-line-strong lg:grid-cols-12"
    >
      <div className="relative lg:col-span-7">
        <WorkFrame item={item} index={0} aspect="aspect-[16/11] lg:aspect-auto lg:h-full" className="rounded-none" />
        {item.facts ? (
          <dl className="absolute inset-x-0 bottom-0 z-[3] grid grid-cols-4 border-t border-white/10 bg-ink/60">
            {item.facts.map((f) => (
              <div
                key={f.label}
                className="flex flex-col-reverse justify-end gap-1.5 border-r border-white/10 px-3 py-4 last:border-r-0 sm:px-5 sm:py-5"
              >
                <dt className="text-[0.7rem] leading-tight text-white/60 sm:text-xs">{f.label}</dt>
                <dd className="display text-2xl sm:text-4xl">{f.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>

      <div className="flex flex-col justify-between gap-10 p-7 sm:p-10 lg:col-span-5 lg:min-h-[30rem]">
        <div>
          <p className="eyebrow text-tally">Case feature · {item.tag}</p>
          <h3 className="display mt-5 text-[clamp(1.9rem,3.2vw,2.9rem)] text-balance">{item.title}</h3>
          <p className="mt-5 leading-relaxed text-bone/70">{item.summary}</p>
        </div>
        <span className="inline-flex items-center gap-2 text-sm font-medium">
          Read the case
          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </Link>
  );
}

function WorkCard({ item, index }: { item: WorkItem; index: number }) {
  return (
    <Link href={`/case-studies/${item.slug}`} className="group block">
      <WorkFrame item={item} index={index} sizes="(min-width: 1024px) 50vw, 100vw" />
      <div className="mt-5 flex items-start justify-between gap-6">
        <div>
          <p className="eyebrow text-mute">{item.tag}</p>
          <h3 className="mt-2 text-2xl font-medium tracking-tight">{item.title}</h3>
          <p className="mt-2 max-w-lg leading-relaxed text-mute">{item.summary}</p>
        </div>
        <span
          aria-hidden
          className="mt-1 grid size-10 shrink-0 place-items-center rounded-full border border-line-strong transition-colors duration-300 group-hover:border-tally group-hover:bg-tally"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}
