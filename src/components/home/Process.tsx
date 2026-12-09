import { process } from "@/src/content/siteContent";
import { Container, SectionHeader } from "../ui/Section";

const ticks = Array.from({ length: 16 }, (_, i) => i);
// Deterministic waveform heights so server and client render the same thing.
const wave = Array.from({ length: 96 }, (_, i) => 22 + Math.round(Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37)) * 70));

export function Process() {
  return (
    <section id="process" aria-labelledby="process-title" className="border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeader
          index="03"
          label="Process"
          title={
            <span id="process-title">
              From the moment to the feed in <span className="accent text-tally">10–15 minutes.</span>
            </span>
          }
          intro="That is the promise in our name, and we keep it across events, corporate work, weddings, institutions and public bodies."
        />

        {/* Edit timeline: the whole job on one sequence */}
        <div
          role="img"
          aria-label="An edit timeline running from 00:00 to 15:00, split into four stages: shoot, edit, render and post."
          className="reveal mt-16 overflow-hidden rounded-md border border-line bg-ink-2 lg:ml-[25%]"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5 font-mono text-[0.68rem] tracking-[0.12em] text-mute uppercase">
            <span>Sequence · On site</span>
            <span className="flex items-center gap-2">
              <span className="rec-dot size-1.5 rounded-full bg-tally" /> Live
            </span>
          </div>

          <div className="relative px-4 pt-3 pb-5">
            {/* Ruler */}
            <div className="relative flex h-6 justify-between font-mono text-[0.6rem] text-mute">
              {ticks.map((t) => (
                <span key={t} className="relative flex w-0 flex-col items-center">
                  <span className={`w-px bg-line-strong ${t % 5 === 0 ? "h-2.5" : "h-1.5"}`} />
                  {t % 5 === 0 ? <span className="mt-1 whitespace-nowrap">{String(t).padStart(2, "0")}:00</span> : null}
                </span>
              ))}
            </div>

            <div className="relative mt-4 space-y-2">
              {/* Video track */}
              <div className="flex gap-1">
                <span className="w-7 shrink-0 self-center font-mono text-[0.6rem] text-mute">V1</span>
                <div className="grid flex-1 grid-cols-4 gap-1">
                  {process.map((p, i) => (
                    <div
                      key={p.title}
                      className={`h-12 truncate rounded-[3px] px-2.5 py-2 text-[0.7rem] font-medium sm:text-xs ${
                        i === 3 ? "bg-tally text-white" : "bg-bone/[0.12] text-bone/85"
                      }`}
                    >
                      <span className="sm:hidden">{p.short}</span>
                      <span className="hidden sm:inline">{p.short === "Render" ? p.short : p.title}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Audio track */}
              <div className="flex gap-1">
                <span className="w-7 shrink-0 self-center font-mono text-[0.6rem] text-mute">A1</span>
                <div className="flex h-9 flex-1 items-center gap-[2px] rounded-[3px] bg-white/[0.04] px-1.5">
                  {wave.map((h, i) => (
                    <span key={i} className="flex-1 rounded-full bg-bone/30" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>

              {/* Playhead */}
              <div aria-hidden className="pointer-events-none absolute inset-y-[-0.5rem] right-0 left-8">
                <div className="anim-playhead absolute inset-y-0 w-px bg-tally">
                  <span className="absolute -top-1 -left-[4px] size-[9px] rotate-45 bg-tally" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:ml-[25%] lg:grid-cols-4 lg:gap-8">
          {process.map((p, i) => (
            <li key={p.title} className="reveal">
              <span className="font-mono text-xs text-tally">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 text-lg font-medium tracking-tight">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-mute">{p.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
