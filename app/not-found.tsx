import type { Metadata } from "next";
import { ButtonLink } from "@/src/components/ui/ButtonLink";
import { RecoveryPage } from "@/src/components/site/RecoveryPage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <RecoveryPage eyebrow="404 · Off the shot list" title="This page didn’t make the cut." action={<ButtonLink href="/" variant="ghost">Watch the story</ButtonLink>}>
      The link may be old or mistyped. The story, our work and the booking form are all on the home page.
    </RecoveryPage>
  );
}
