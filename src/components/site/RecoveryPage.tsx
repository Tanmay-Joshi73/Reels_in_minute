import type { ReactNode } from "react";
import { whatsappLink } from "@/src/content/siteContent";
import { ButtonLink } from "@/src/components/ui/ButtonLink";
import { Container } from "@/src/components/ui/Section";
import { SkipTarget } from "@/src/components/ui/SkipTarget";
import { Header } from "./Header";

/** Shared body of the 404 and error pages: say what happened, then offer the way back and the booking. */
export function RecoveryPage({ eyebrow, title, children, action }: { eyebrow: string; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <>
      <Header />
      <SkipTarget />
      <Container className="flex min-h-[70svh] flex-col justify-center py-24">
        <p className="eyebrow text-tally-text">{eyebrow}</p>
        <h1 className="display mt-4 max-w-3xl text-[clamp(2.4rem,6vw,5rem)] text-balance">{title}</h1>
        <p className="mt-5 max-w-lg leading-relaxed text-mute">{children}</p>
        <div className="mt-9 flex flex-wrap gap-3">
          {action}
          <ButtonLink href="/#contact">Book a shoot</ButtonLink>
          <ButtonLink href={whatsappLink("Hi Reels in Minutes, I'd like to book a shoot.")} external variant="ghost">
            WhatsApp us
          </ButtonLink>
        </div>
      </Container>
    </>
  );
}
