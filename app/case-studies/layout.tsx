import { Header } from "@/src/components/site/Header";
import { SkipTarget } from "@/src/components/ui/SkipTarget";

export default function CaseStudiesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <SkipTarget />
      {children}
    </>
  );
}
