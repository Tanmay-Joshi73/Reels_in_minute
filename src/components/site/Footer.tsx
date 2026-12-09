import Image from "next/image";
import Link from "next/link";
import { nav, site } from "@/src/content/siteContent";
import { Container } from "../ui/Section";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-line bg-ink pt-16 pb-10 text-sm text-mute">
      <Container>
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo />
            <p className="mt-6 max-w-sm leading-relaxed">
              Instant reels, shot, edited and posted on site across {site.location}.
            </p>
          </div>

          <nav aria-label="Footer" className="md:col-span-3">
            <p className="eyebrow mb-4 text-bone/50">Explore</p>
            <ul className="space-y-2.5">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="transition-colors hover:text-bone">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/#contact" className="transition-colors hover:text-bone">
                  Contact
                </Link>
              </li>
            </ul>
          </nav>

          <div className="md:col-span-4">
            <p className="eyebrow mb-4 text-bone/50">Get in touch</p>
            <ul className="space-y-2.5">
              <li>
                <a href={site.contact.phonePrimaryHref} className="transition-colors hover:text-bone">
                  {site.contact.phonePrimary}
                </a>
              </li>
              <li>
                <a href={`mailto:${site.contact.email}`} className="break-all transition-colors hover:text-bone">
                  {site.contact.email}
                </a>
              </li>
              <li>
                <a
                  href={site.contact.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-bone"
                >
                  Instagram {site.contact.instagramHandle}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-6 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Image
              src="/images/logo-reddy-arts.png"
              alt="Reddy Arts Media"
              width={996}
              height={346}
              className="h-7 w-auto opacity-70"
            />
            <span className="text-xs leading-snug">
              A {site.parent.name} brand
              <br />
              Film and media production since {site.parent.since}
            </span>
          </div>
          <p className="text-xs">© {site.name}. All rights reserved.</p>
        </div>
        <p className="mt-4 text-[0.7rem] leading-relaxed opacity-60">
          Sample-edit footage:{" "}
          <a
            className="underline underline-offset-2"
            href="https://commons.wikimedia.org/wiki/File:Festival_d%27%C3%A9t%C3%A9_de_Qu%C3%A9bec.webm"
            rel="noopener noreferrer"
            target="_blank"
          >
            “Festival d’été de Québec”
          </a>{" "}
          by Wilfredo Rodríguez,{" "}
          <a
            className="underline underline-offset-2"
            href="https://creativecommons.org/licenses/by/3.0/"
            rel="noopener noreferrer license"
            target="_blank"
          >
            CC BY 3.0
          </a>
          , cropped, re-timed, graded and captioned. Used as a demonstration only, not client work.
        </p>
      </Container>
    </footer>
  );
}
