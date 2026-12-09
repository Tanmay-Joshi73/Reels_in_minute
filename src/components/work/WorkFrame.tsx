import Image from "next/image";
import type { WorkItem } from "@/src/content/siteContent";

type Props = {
  item: WorkItem;
  index: number;
  /** Tailwind aspect class for the frame. */
  aspect?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
};

/**
 * The visual for a piece of work. Uses the real photo when one exists, and
 * otherwise a typographic "slate" frame, so no stock or placeholder footage
 * stands in for actual client work.
 */
export function WorkFrame({ item, index, aspect = "aspect-[16/10]", sizes = "100vw", priority, className = "" }: Props) {
  const slate = String(index + 1).padStart(2, "0");

  return (
    <div className={`viewfinder relative overflow-hidden rounded-[6px] bg-ink-3 ${aspect} ${className}`}>
      {item.image ? (
        <>
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes={sizes}
            preload={priority}
            className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-ink/10" />
        </>
      ) : (
        <div aria-hidden className="frame-tone absolute inset-0">
          <span className="accent absolute right-6 -bottom-[0.18em] text-[clamp(7rem,18vw,15rem)] leading-none text-white/[0.07] transition-colors duration-700 group-hover:text-tally/25">
            {slate}
          </span>
        </div>
      )}

      {/* Slate metadata, like a clapperboard read-out */}
      <div className="absolute inset-x-0 top-0 z-[3] flex items-center justify-between px-10 pt-[13px] font-mono text-[0.68rem] tracking-[0.12em] text-white/75 uppercase">
        <span className="flex items-center gap-2">
          <span aria-hidden className="size-1.5 rounded-full bg-tally" />
          Scene {slate}
        </span>
        <span className="hidden sm:inline">Reels in Minutes</span>
      </div>
    </div>
  );
}
