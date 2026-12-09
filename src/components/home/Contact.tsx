import Image from "next/image";
import { site, whatsappLink } from "@/src/content/siteContent";
import { Container } from "../ui/Section";
import { EnquiryForm } from "./EnquiryForm";

export function Contact() {
  const channels = [
    {
      label: "Phone & WhatsApp",
      value: site.contact.phonePrimary,
      href: whatsappLink("Hi Reels in Minutes, I'd like to discuss an event."),
      external: true,
    },
    { label: "Alternate phone", value: site.contact.phoneSecondary, href: site.contact.phoneSecondaryHref },
    { label: "Email", value: site.contact.email, href: `mailto:${site.contact.email}` },
    { label: "Instagram", value: site.contact.instagramHandle, href: site.contact.instagramUrl, external: true },
  ];

  return (
    <section id="contact" aria-labelledby="contact-title" className="py-24 sm:py-32">
      <Container>
        <div className="reveal grid gap-8 lg:grid-cols-12 lg:gap-12">
          <p className="eyebrow flex items-center gap-3 text-mute lg:col-span-3 lg:pt-3">
            <span className="text-tally">05</span>
            <span aria-hidden className="h-px w-8 bg-current opacity-40" />
            Contact
          </p>
          <div className="lg:col-span-9">
            <h2 id="contact-title" className="display text-[clamp(2.5rem,6.4vw,5.75rem)] text-balance">
              Tell us the date. <span className="accent text-tally">We’ll have it on the feed that night.</span>
            </h2>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-mute">
              Rates on request. Send us the event, the dates and how many reels you need, and we will send you a plan
              and a quote.
            </p>
          </div>
        </div>

        <div className="mt-16 grid gap-6 lg:grid-cols-12">
          <div className="reveal rounded-md border border-line bg-ink-2 p-6 sm:p-10 lg:col-span-8">
            <EnquiryForm />
          </div>

          <aside className="reveal flex flex-col gap-6 lg:col-span-4">
            <ul className="divide-y divide-line rounded-md border border-line">
              {channels.map((c) => (
                <li key={c.label}>
                  <a
                    href={c.href}
                    {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="group flex flex-col gap-1 px-6 py-5 transition-colors hover:bg-white/[0.03]"
                  >
                    <span className="eyebrow text-mute">{c.label}</span>
                    <span className="break-all text-lg font-medium transition-colors group-hover:text-tally">
                      {c.value}
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-5 rounded-md border border-line p-5">
              <Image
                src={site.contact.qrImage}
                alt={`QR code for ${site.contact.instagramHandle} on Instagram`}
                width={400}
                height={400}
                className="size-24 shrink-0 rounded-sm bg-white p-1.5"
              />
              <p className="text-sm leading-relaxed text-mute">
                Scan to watch the reels. 340+ reels and 19M+ views, all on our Instagram handle.
              </p>
            </div>
          </aside>
        </div>
      </Container>
    </section>
  );
}
