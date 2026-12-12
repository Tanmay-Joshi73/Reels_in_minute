import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { site, whatsappLink, work } from "@/src/content/siteContent";
import { ButtonLink } from "@/src/components/ui/ButtonLink";
import { Container } from "@/src/components/ui/Section";
import { WorkFrame } from "@/src/components/work/WorkFrame";

type PageProps = { params: Promise<{ slug: string }> };

const find = (slug: string) => work.findIndex((w) => w.slug === slug);

export function generateStaticParams() {
  return work.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = work[find(slug)];
  if (!item) return { title: "Case study not found" };
  // Next merges metadata shallowly: a page's openGraph/twitter replace the layout's, so restate the shared fields.
  const url = `/case-studies/${item.slug}`;
  const title = `${item.title} · ${site.name}`;
  const image = item.image?.src ?? "/images/og-image.jpg";
  return {
    title: item.title,
    description: item.summary,
    alternates: { canonical: url },
    openGraph: { title, description: item.summary, url, siteName: site.name, images: [image], locale: "en_IN", type: "article" },
    twitter: { card: "summary_large_image", title, description: item.summary, images: [image] },
  };
}

export default async function CaseStudyPage({ params }: PageProps) {
  const { slug } = await params;
  const index = find(slug);
  if (index === -1) notFound();

  const item = work[index];
  const next = work[(index + 1) % work.length];

  return (
    <article>
      <Container className="pt-10 pb-20 sm:pt-14 sm:pb-28">
        <Link
          href="/#selected-work"
          className="group inline-flex items-center gap-2 text-sm text-mute transition-colors hover:text-bone"
        >
          <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
          All work
        </Link>

        <header className="mt-12 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="anim-intro eyebrow flex items-center gap-3 text-tally-text">
              <span aria-hidden className="size-1.5 rounded-full bg-tally" />
              {item.tag}
            </p>
            <h1 className="anim-intro display mt-6 text-[clamp(2.5rem,6.5vw,5.5rem)] text-balance">{item.title}</h1>
          </div>
          <p className="anim-intro-late self-end text-lg leading-relaxed text-bone/70 lg:col-span-4">{item.summary}</p>
        </header>

        <div className="anim-fade mt-14">
          <WorkFrame item={item} index={index} aspect="aspect-[16/9]" priority sizes="(min-width: 1320px) 1240px, 100vw" />
          {item.image?.caption ? <p className="mt-3 text-sm text-mute">{item.image.caption}</p> : null}
        </div>

        <div className="mt-16 grid gap-12 lg:grid-cols-12">
          {item.facts ? (
            <dl className="grid grid-cols-2 gap-px self-start overflow-hidden rounded-md bg-line lg:col-span-5">
              {item.facts.map((f) => (
                <div key={f.label} className="flex flex-col-reverse justify-end gap-2 bg-ink p-6">
                  <dt className="text-sm text-mute">{f.label}</dt>
                  <dd className="display text-4xl sm:text-5xl">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className={item.facts ? "lg:col-span-6 lg:col-start-7" : "lg:col-span-7"}>
            <h2 className="eyebrow text-mute">What we covered</h2>
            <ul className="mt-6 border-t border-line">
              {item.scope.map((s) => (
                <li key={s} className="flex items-start gap-4 border-b border-line py-4 text-lg">
                  <span aria-hidden className="mt-3 size-1.5 shrink-0 rounded-full bg-tally" />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>

      <section aria-label="Next steps" className="border-t border-line bg-ink-2">
        <Container className="grid gap-12 py-20 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="display text-[clamp(2rem,4.5vw,3.75rem)] text-balance">
              Planning something <span className="accent text-tally-text">similar?</span>
            </h2>
            <p className="mt-5 max-w-lg leading-relaxed text-mute">
              Send us the event, the dates and how many reels you need, and we will send you a plan and a quote.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/#contact">Book the crew</ButtonLink>
              <ButtonLink
                href={whatsappLink(`Hi Reels in Minutes, I saw the ${item.title} work and would like similar coverage.`)}
                external
                variant="ghost"
              >
                WhatsApp us
              </ButtonLink>
            </div>
          </div>

          <Link
            href={`/case-studies/${next.slug}`}
            className="group flex flex-col justify-between gap-8 rounded-md border border-line p-7 transition-colors hover:border-line-strong lg:col-span-5"
          >
            <span className="eyebrow text-mute">Next case</span>
            <span className="flex items-end justify-between gap-6">
              <span>
                <span className="eyebrow block text-tally-text">{next.tag}</span>
                <span className="mt-2 block text-2xl font-medium tracking-tight">{next.title}</span>
              </span>
              <ArrowUpRight className="size-6 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </Link>
        </Container>
      </section>
    </article>
  );
}
