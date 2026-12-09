import Image from "next/image";
import { clients, numbers } from "@/src/content/siteContent";
import { Container } from "../ui/Section";

/** Results and client logos together: the trust layer right after the hero. */
export function Proof() {
  return (
    <section aria-labelledby="proof-title" className="border-b border-line py-20 sm:py-24">
      <Container>
        <div className="reveal grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <h2 id="proof-title" className="display text-3xl sm:text-4xl">
              {numbers.heading}
            </h2>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-mute">
              {numbers.note} <span className="block pt-2 text-xs">{numbers.source}</span>
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-line lg:col-span-9 lg:grid-cols-4">
            {numbers.items.map((n) => (
              <div key={n.label} className="flex flex-col-reverse justify-between gap-8 bg-ink p-6 sm:p-8">
                <dt className="text-sm text-mute">{n.label}</dt>
                <dd className="display text-[clamp(2.5rem,5vw,4rem)] tabular-nums">{n.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="reveal mt-20">
          <p className="eyebrow text-mute">Trusted in our first two months</p>
          <ul className="mt-8 grid grid-cols-3 items-center gap-x-6 gap-y-10 sm:grid-cols-4 lg:grid-cols-6">
            {clients.map((c) => (
              <li key={c.name} className="flex h-14 items-center justify-center">
                <Image
                  src={c.logo}
                  alt={c.name}
                  title={c.name}
                  width={c.w}
                  height={c.h}
                  sizes="160px"
                  className="max-h-12 w-auto max-w-[8.5rem] object-contain opacity-55 transition-opacity duration-300 hover:opacity-100"
                />
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
