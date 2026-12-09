import { sectors, services } from "@/src/content/siteContent";
import { Container, SectionHeader } from "../ui/Section";

export function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="border-t border-line bg-ink-2 py-24 sm:py-32">
      <Container>
        <SectionHeader
          index="02"
          label="Services"
          title={
            <span id="services-title">
              One crew, <span className="accent">every kind of reel.</span>
            </span>
          }
          intro="Every format is shot, edited and delivered on site, by the same team, at the same standard."
        />

        <ol className="mt-16 grid border-t border-line md:grid-cols-2 md:gap-x-12 lg:ml-[25%] lg:gap-x-16">
          {services.map((s, i) => (
            <li
              key={s.title}
              className="reveal group grid grid-cols-[3rem_1fr] gap-x-4 border-b border-line py-7 transition-colors duration-300"
            >
              <span className="pt-1.5 font-mono text-xs text-mute transition-colors duration-300 group-hover:text-tally">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="text-xl font-medium tracking-tight sm:text-2xl">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-mute">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="reveal mt-24 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <p className="eyebrow text-mute">Who we serve</p>
            <p className="mt-4 max-w-xs text-2xl leading-snug font-medium tracking-tight">
              If it happens, it can be on your feed <span className="accent text-tally">today.</span>
            </p>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-md bg-line sm:grid-cols-2 lg:col-span-9 lg:grid-cols-4">
            {sectors.map((s) => (
              <li key={s.title} className="bg-ink-2 p-6 transition-colors duration-300 hover:bg-ink-3">
                <h3 className="font-medium">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{s.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
