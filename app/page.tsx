import { Hero } from "@/src/components/home/Hero";
import { Proof } from "@/src/components/home/Proof";
import { Work } from "@/src/components/home/Work";
import { Services } from "@/src/components/home/Services";
import { Process } from "@/src/components/home/Process";
import { Studio } from "@/src/components/home/Studio";
import { Contact } from "@/src/components/home/Contact";

export default function Home() {
  return (
    <>
      <Hero />
      <Proof />
      <Work />
      <Services />
      <Process />
      <Studio />
      <Contact />
    </>
  );
}
