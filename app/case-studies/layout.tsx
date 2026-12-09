import { Header } from "@/src/components/site/Header";

export default function CaseStudiesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      {children}
    </>
  );
}
