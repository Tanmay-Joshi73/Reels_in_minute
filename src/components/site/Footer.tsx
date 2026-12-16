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
            <ul aria-label="Social" className="mt-6 flex items-center gap-3">
              <li>
                <a
                  href={site.contact.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Reels in Minutes on Instagram"
                  className="grid size-10 place-items-center rounded-full border border-line text-bone/80 transition-colors hover:border-tally hover:text-bone"
                >
                  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                    <circle cx="12" cy="12" r="4.2" />
                    <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" stroke="none" />
                  </svg>
                </a>
              </li>
              <li>
                <a
                  href={site.contact.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Reels in Minutes on LinkedIn"
                  className="grid size-10 place-items-center rounded-full border border-line text-bone/80 transition-colors hover:border-tally hover:text-bone"
                >
                  <svg viewBox="0 0 24 24" className="size-[17px]" fill="currentColor" aria-hidden>
                    <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.83v1.54h.06c.53-1.01 1.84-2.08 3.79-2.08 4.05 0 4.8 2.67 4.8 6.13V21h-4v-5.07c0-1.21-.02-2.77-1.69-2.77-1.69 0-1.95 1.32-1.95 2.68V21h-4V9.75Z" />
                  </svg>
                </a>
              </li>
            </ul>
          </div>

          <nav aria-label="Footer" className="md:col-span-3 md:col-start-10">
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
        <p className="mt-4 text-[0.7rem] leading-relaxed text-mute">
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
