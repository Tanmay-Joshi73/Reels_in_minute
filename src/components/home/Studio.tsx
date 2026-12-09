import Image from "next/image";
import { parentCompany, reasons, site } from "@/src/content/siteContent";
import { Container, SectionHeader } from "../ui/Section";

/** Who we are, why us, and the production house behind the brand. */
export function Studio() {
  const facts = [
    { label: "Launched", value: site.launched, sub: site.location },
    { label: "Co-founders", value: site.founders.join(" & "), sub: site.parent.name },
    { label: "Crew", value: site.crew, sub: site.crewRoles },
  ];

  return (
    <section id="studio" aria-labelledby="studio-title" className="bg-bone py-24 text-ink sm:py-32">
      <Container>
        <SectionHeader
          tone="light"
          index="04"
          label="Studio"
          title={
            <span id="studio-title">
              Shot, cut and posted <span className="accent">while the event is still on.</span>
            </span>
          }
        />

        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          <div className="reveal space-y-5 text-lg leading-relaxed text-ink/75 lg:col-span-6 lg:col-start-4">
            <p>
              Reels in Minutes launched in {site.launched} as the instant content arm of Reddy Arts Media, a
              production house with more than two decades in film and media.
            </p>
            <p>
              Most content reaches the feed days after the moment has passed. Ours goes out while people are still
              in the room, which is when they share it. We keep the quality the same at that speed and at volume,
              whether the brief is a factory floor, a festival ground or a wedding.
            </p>
          </div>

          <dl className="reveal grid content-start gap-6 lg:col-span-3">
            {facts.map((f) => (
              <div key={f.label} className="border-t border-ink/15 pt-4">
                <dt className="eyebrow text-mute-dark">{f.label}</dt>
                <dd className="mt-2 font-medium">{f.value}</dd>
                <dd className="text-sm text-ink/60">{f.sub}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Why us */}
        <ul className="mt-20 grid gap-px overflow-hidden rounded-md bg-ink/10 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map((r, i) => (
            <li key={r.title} className="reveal bg-bone-2/60 p-7 sm:p-8">
              <span className="font-mono text-xs text-tally">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 text-xl font-semibold tracking-tight">{r.title}</h3>
              <p className="mt-2 leading-relaxed text-ink/65">{r.text}</p>
            </li>
          ))}
        </ul>

        {/* Parent company */}
        <div className="reveal mt-6 overflow-hidden rounded-md bg-ink text-bone">
          <div className="grid gap-12 p-7 sm:p-10 lg:grid-cols-12 lg:p-14">
            <div className="lg:col-span-5">
              <Image
                src="/images/logo-reddy-arts.png"
                alt="Reddy Arts Media"
                width={996}
                height={346}
                className="h-10 w-auto"
              />
              <h3 className="display mt-10 text-[clamp(1.9rem,3.4vw,3rem)] text-balance">
                Twenty-three years of film <span className="accent">behind every reel.</span>
              </h3>
              <p className="mt-6 leading-relaxed text-bone/65">{parentCompany.story}</p>

              <ul className="mt-10 space-y-3 border-t border-line pt-6">
                {parentCompany.leadership.map((p) => (
                  <li key={p.name} className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-sm text-mute">{p.role}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6 lg:col-start-7">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-8">
                {parentCompany.stats.map((s) => (
                  <div key={s.label} className="flex flex-col-reverse justify-end gap-2 border-t border-line pt-4">
                    <dt className="text-sm leading-snug text-mute">{s.label}</dt>
                    <dd className="display text-5xl tabular-nums">{s.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-12 grid gap-8 sm:grid-cols-2">
                {parentCompany.clients.map((g) => (
                  <div key={g.group}>
                    <p className="eyebrow text-tally">{g.group}</p>
                    <ul className="mt-3 space-y-1.5 text-sm text-bone/70">
                      {g.names.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
